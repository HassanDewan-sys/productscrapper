'use client';

import { useState } from 'react';
import { ScrapedProduct } from '@/types/product';

export default function HomePage() {
  const [url, setUrl] = useState('');
  const [loadingScrape, setLoadingScrape] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [product, setProduct] = useState<ScrapedProduct | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleScrape = async () => {
    setMessage(null);
    if (!url) {
      setMessage('Please enter a product URL.');
      return;
    }
    setLoadingScrape(true);

    try {
      const res = await fetch('/api/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to scrape');
      }
      setProduct(data.product);
      setMessage('Product fetched successfully. You can edit before uploading.');
    } catch (err: any) {
      setMessage(err.message || 'Error while scraping');
    } finally {
      setLoadingScrape(false);
    }
  };

  const handleUpload = async () => {
    if (!product) return;
    setUploading(true);
    setMessage(null);

    try {
      const res = await fetch('/api/push-to-woo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload to WooCommerce');
      }
      setMessage(`Uploaded to WooCommerce. Product ID: ${data.created.id}`);
    } catch (err: any) {
      setMessage(err.message || 'Error while uploading');
    } finally {
      setUploading(false);
    }
  };

  const updateProductField = (field: keyof ScrapedProduct, value: any) => {
    if (!product) return;
    setProduct({ ...product, [field]: value });
  };

  return (
    <main className="page">
      <h1 className="page-title">Product Scraper → WooCommerce Sync</h1>
      <p className="page-subtitle">
        Paste any product URL (e.g. Clash Graphics), scrape all variations &amp; prices,
        tweak data, then send to your WooCommerce store automatically.
      </p>

      {/* URL Card */}
      <div className="card">
        <h2 className="card-title">Step 1 – Enter Source Product URL</h2>
        <div className="field-row">
          <input
            className="input"
            placeholder="https://www.clashgraphics.com/poly-wristbands/"
            value={url}
            onChange={e => setUrl(e.target.value)}
          />
          <button
            className="button primary"
            onClick={handleScrape}
            disabled={loadingScrape}
          >
            {loadingScrape ? 'Fetching…' : 'Fetch Product'}
          </button>
        </div>
        <p className="hint">
          Puppeteer will open this page on the server, read all options &amp; prices,
          and send the data back to you.
        </p>
      </div>

      {message && <div className="alert">{message}</div>}

      {product && (
        <>
          {/* Basic Info Card */}
          <div className="card">
            <h2 className="card-title">Step 2 – Edit Basic Details (optional)</h2>

            <label className="label">
              Product Name
              <input
                className="input"
                value={product.name}
                onChange={e => updateProductField('name', e.target.value)}
              />
            </label>

            <label className="label">
              Base Price (for simple product / fallback)
              <input
                className="input"
                type="number"
                value={product.basePrice ?? ''}
                onChange={e =>
                  updateProductField(
                    'basePrice',
                    e.target.value ? Number(e.target.value) : null,
                  )
                }
              />
            </label>

            <label className="label">
              Description (HTML allowed)
              <textarea
                className="textarea"
                rows={5}
                value={product.descriptionHtml || ''}
                onChange={e => updateProductField('descriptionHtml', e.target.value)}
              />
            </label>
          </div>

          {/* Images Card */}
          <div className="card">
            <h2 className="card-title">Images</h2>
            <p className="hint">You can remove image URLs you don&apos;t want to send.</p>
            <div className="image-list">
              {product.images.map((img, idx) => (
                <div key={img + idx} className="image-item">
                  <img src={img} alt="" />
                  <input
                    className="input small"
                    value={img}
                    onChange={e => {
                      const imgs = [...product.images];
                      imgs[idx] = e.target.value;
                      updateProductField('images', imgs);
                    }}
                  />
                  <button
                    className="button ghost small"
                    onClick={() => {
                      const imgs = product.images.filter((_, i) => i !== idx);
                      updateProductField('images', imgs);
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Variants Card (read-only JSON-ish view for now) */}
          <div className="card">
            <h2 className="card-title">Variants &amp; Prices (read-only preview)</h2>
            <p className="hint">
              Each line is one combination of attributes with its price. You can still
              edit the JSON below manually if you want full control.
            </p>
            <div className="variant-preview">
              <pre>
                {product.variants
                  .slice(0, 50)
                  .map(v => `${v.id} => ${v.price ?? 'N/A'}`)
                  .join('\n') || 'No variants found'}
                {product.variants.length > 50 &&
                  `\n...and ${product.variants.length - 50} more variants`}
              </pre>
            </div>

            <label className="label">
              Raw product JSON (advanced users only)
              <textarea
                className="textarea"
                rows={10}
                value={JSON.stringify(product, null, 2)}
                onChange={e => {
                  try {
                    const parsed = JSON.parse(e.target.value);
                    setProduct(parsed);
                    setMessage(null);
                  } catch {
                    setMessage('Invalid JSON – not applied.');
                  }
                }}
              />
            </label>
          </div>

          {/* Upload Button Card */}
          <div className="card">
            <h2 className="card-title">Step 3 – Send to WooCommerce</h2>
            <p className="hint">
              Make sure your WooCommerce REST keys &amp; URL are in <code>.env.local</code>.
            </p>
            <button
              className="button primary"
              onClick={handleUpload}
              disabled={uploading}
            >
              {uploading ? 'Uploading…' : 'Upload to WooCommerce'}
            </button>
          </div>
        </>
      )}
    </main>
  );
}