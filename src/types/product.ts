import type { StaticImageData } from "next/image";

export interface ProductVariant {
  id: string;
  shade: string;
  note?: string;
  swatchHex: string;
  price?: number;
  image: StaticImageData;
  alt: string;
  objectPosition?: string;
}

export interface ProductDescription {
  heading: string;
  body: string;
  highlights: string[];
}

export interface Product {
  slug: string;
  name: string;
  shortDescription: string;
  price: number;
  category: string;
  badge?: string;
  heroImage: StaticImageData;
  heroAlt: string;
  heroObjectPosition?: string;
  description: ProductDescription;
  variants: ProductVariant[];
}
