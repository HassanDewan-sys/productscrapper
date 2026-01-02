import WooCommerceRestApi from '@woocommerce/woocommerce-rest-api';
import { ScrapedProduct, ProductVariant } from '@/types/product';

const {
  WOO_BASE_URL,
  WOO_CONSUMER_KEY,
  WOO_CONSUMER_SECRET,
} = process.env;

if (!WOO_BASE_URL || !WOO_CONSUMER_KEY || !WOO_CONSUMER_SECRET) {
  console.warn('⚠️ WooCommerce env vars missing. Set WOO_BASE_URL, WOO_CONSUMER_KEY, WOO_CONSUMER_SECRET in .env.local');
}

export const wooApi = new WooCommerceRestApi({
  url: WOO_BASE_URL || '',
  consumerKey: WOO_CONSUMER_KEY || '',
  consumerSecret: WOO_CONSUMER_SECRET || '',
  version: 'wc/v3',
});

export async function createWooProductFromScraped(scraped: ScrapedProduct) {
  // Basic mapping: variable product with attributes
  const hasVariants = scraped.variants && scraped.variants.length > 0;

  const attributeNames = Array.from(
    new Set(
      scraped.attributes.map(a => a.name),
    ),
  );

  const wooAttributes =
    attributeNames.length > 0
      ? attributeNames.map(name => ({
          name,
          visible: true,
          variation: true,
          options: Array.from(
            new Set(
              scraped.variants
                .map(v => v.attributes[name])
                .filter(Boolean),
            ),
          ),
        }))
      : [];

  const payload: any = {
    name: scraped.name,
    type: hasVariants ? 'variable' : 'simple',
    regular_price: !hasVariants && scraped.basePrice != null ? String(scraped.basePrice) : undefined,
    description: scraped.descriptionHtml || '',
    images: scraped.images.map(src => ({ src })),
    attributes: wooAttributes,
  };

  // 1) Create main product
  const productRes = await wooApi.post('products', payload);
  const product = productRes.data;

  // 2) If variants exist, create them
  if (hasVariants) {
    const variantsToCreate: ProductVariant[] = scraped.variants;

    for (const variant of variantsToCreate) {
      const variationPayload: any = {
        regular_price:
          variant.price != null
            ? String(variant.price)
            : scraped.basePrice != null
            ? String(scraped.basePrice)
            : '0',
        attributes: attributeNames.map(name => ({
          name,
          option: variant.attributes[name],
        })),
      };

      await wooApi.post(`products/${product.id}/variations`, variationPayload);
    }
  }

  return product;
}