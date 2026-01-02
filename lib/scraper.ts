import puppeteer from 'puppeteer';
import { ScrapedProduct, ProductAttribute, ProductVariant } from '@/types/product';

function extractPrice(text: string | null | undefined): number | null {
  if (!text) return null;
  const match = text.replace(/,/g, '').match(/[\d.]+/);
  return match ? parseFloat(match[0]) : null;
}

// Node side sleep helper (500ms, etc.)
function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Cartesian product utility: [[a,b], [1,2]] -> [[a,1],[a,2],[b,1],[b,2]]
function cartesianProduct<T>(arrays: T[][]): T[][] {
  return arrays.reduce<T[][]>(
    (acc, curr) =>
      acc
        .map(a => curr.map(b => [...a, b]))
        .flat(),
    [[] as T[]],
  );
}

export async function scrapeProduct(url: string): Promise<ScrapedProduct> {
  const browser = await puppeteer.launch({
    headless: true,
    // args: ['--no-sandbox', '--disable-setuid-sandbox'], // agar zarurat ho to
  });

  try {
    const page = await browser.newPage();

    const fiveHoursMs = 5 * 60 * 60 * 1000;
    page.setDefaultNavigationTimeout(fiveHoursMs);
    page.setDefaultTimeout(fiveHoursMs);

    await page.goto(url, {
      waitUntil: 'networkidle0',
      timeout: fiveHoursMs,
    });

    // STEP 1: basic info, images, attributes
    const baseData = await page.evaluate(() => {
      const productRoot = document.querySelector(
        '.productView[data-event-type="product"]',
      ) as HTMLElement | null;

      const name =
        productRoot?.dataset.name ||
        productRoot?.querySelector('.productView-title')?.textContent?.trim() ||
        document.querySelector('h1')?.textContent?.trim() ||
        '';

      const basePriceData = productRoot?.dataset.productPrice || null;

      const imageUrls = new Set<string>();
      document
        .querySelectorAll<HTMLImageElement>(
          '.productView-images [data-image-gallery-main] img, .productView-thumbnails img',
        )
        .forEach(img => {
          const src = img.getAttribute('src') || img.getAttribute('data-src') || '';
          if (src) imageUrls.add(src);
        });

      const descEl =
        document.querySelector('.productView-description') ||
        document.querySelector('[itemprop="description"]') ||
        null;
      const descriptionHtml = descEl ? descEl.innerHTML : null;

      const attributeFields = Array.from(
        document.querySelectorAll<HTMLElement>('[data-product-attribute="set-select"]'),
      );

      const attributes = attributeFields.map(field => {
        const labelEl = field.querySelector('label');
        const selectEl = field.querySelector('select') as HTMLSelectElement | null;
        const name = labelEl?.childNodes[0]?.textContent?.trim() || 'Option';
        const domId = selectEl?.id || '';

        const options = Array.from(selectEl?.options || []).map(opt => ({
          value: opt.value,
          label: opt.textContent?.trim() || '',
        }));

        return {
          domId,
          name,
          options,
        };
      });

      return {
        name,
        basePriceData,
        images: Array.from(imageUrls),
        descriptionHtml,
        attributes,
      };
    });

    const basePrice =
      baseData.basePriceData != null ? parseFloat(baseData.basePriceData) : null;

    const attributes: ProductAttribute[] = baseData.attributes;

    const optionValuesArray = attributes.map(attr =>
      attr.options
        .map(o => o.value)
        .filter(v => v !== ''), // "Choose Options" hata do
    );

    let variants: ProductVariant[] = [];

    if (optionValuesArray.length > 0) {
      const combos = cartesianProduct(optionValuesArray);

      // 👉 Debug/test ke liye pehle limit rakh lo, baad mein hata dena
      // const MAX_COMBOS = 200;
      // const combosToRun = combos.slice(0, MAX_COMBOS);
      const combosToRun = combos;

      for (const combo of combosToRun) {
        for (let i = 0; i < attributes.length; i++) {
          const attr = attributes[i];
          const value = combo[i];
          if (attr.domId && value) {
            await page.select(`#${attr.domId}`, value);
          }
        }

        // Yahan pe pehle page.waitForTimeout tha:
        // await page.waitForTimeout(500);
        // Ab hum Node side sleep use kar rahe hain:
        await sleep(500);

        const priceText = await page.evaluate(() => {
          const el =
            document.querySelector('[data-product-price-with-tax]') ||
            document.querySelector('[data-product-price-without-tax]') ||
            document.querySelector('.price.price--withoutTax') ||
            document.querySelector('.price');
          return el?.textContent || '';
        });

        const price = extractPrice(priceText);

        const attributesMap: Record<string, string> = {};
        combo.forEach((value, idx) => {
          const attr = attributes[idx];
          const opt = attr.options.find(o => o.value === value);
          attributesMap[attr.name] = opt?.label || value;
        });

        const id = Object.entries(attributesMap)
          .map(([k, v]) => `${k}:${v}`)
          .join('|');

        variants.push({
          id,
          attributes: attributesMap,
          price,
        });
      }
    }

    const scraped: ScrapedProduct = {
      sourceUrl: url,
      name: baseData.name,
      descriptionHtml: baseData.descriptionHtml,
      images: baseData.images,
      basePrice,
      attributes,
      variants,
    };

    return scraped;
  } finally {
    await browser.close();
  }
}