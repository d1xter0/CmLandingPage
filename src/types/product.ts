import type { StaticImageData } from "next/image";

export interface BagVariant {
  id: string;
  shade: string;
  scarfNote: string;
  swatchHex: string;
  price: number;
  image: StaticImageData;
  alt: string;
  objectPosition: string;
}
