export interface ProductAttributeOption {
  value: string;
  label: string;
}

export interface ProductAttribute {
  /** e.g. "attribute_select_3359" */
  domId: string;
  name: string;
  options: ProductAttributeOption[];
}

export interface ProductVariant {
  id: string; // combination key, e.g. "Color:Aqua|Quantity:100|..."
  attributes: Record<string, string>; // { Color: "Aqua", Quantity: "100", ... }
  price: number | null;
}

export interface ScrapedProduct {
  sourceUrl: string;
  name: string;
  descriptionHtml?: string | null;
  images: string[];
  basePrice: number | null;
  attributes: ProductAttribute[];
  variants: ProductVariant[];
}