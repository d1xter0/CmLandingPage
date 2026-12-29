import groupImg from "../../public/images/optimized/collection-hero.webp";
import sandImg from "../../public/images/optimized/sand-beige.webp";
import noirImg from "../../public/images/optimized/noir-black.webp";
import cognacImg from "../../public/images/optimized/cognac-suede.webp";
import espressoImg from "../../public/images/optimized/espresso-brown.webp";
import logoImg from "../../public/images/LogoNoBg.png";
import { siteConfig } from "@/lib/site";
import type { BagVariant } from "@/types/product";

export const HERO_IMAGE = groupImg;
export const BRAND_LOGO = logoImg;
export const PRODUCT_NAME = "Le Sac Foulard";

export const PRODUCT_DESCRIPTION = {
  heading: "Élégance structurée, pensée pour le quotidien",
  body: "Alliant allure intemporelle et finitions soignées, Le Sac Foulard se distingue par sa silhouette rigide qui garde toujours sa forme, sa chaîne habillée d'un foulard en soie tressée et ses détails dorés. Spacieux sans être encombrant, il accueille facilement téléphone, portefeuille, lunettes et essentiels — à la main comme en bandoulière.",
  highlights: [
    "Foulard en soie assorti et tressé sur chaîne dorée",
    "Porté main ou épaule grâce à sa bandoulière amovible",
    "Finitions soignées avec détails métalliques dorés et pieds de protection",
    "Livraison rapide dans les 58 wilayas · Paiement à la livraison",
  ],
} as const;

export const BAG_VARIANTS: BagVariant[] = [
  {
    id: "sand-beige",
    shade: "Beige Sable",
    scarfNote: "Foulard en soie émeraude",
    swatchHex: "#C7B59B",
    price: siteConfig.productPrice,
    image: sandImg,
    alt: "Sac structuré Beige Sable à poignée supérieure avec chaîne et foulard en soie émeraude",
    objectPosition: "76% 52%",
  },
  {
    id: "noir-black",
    shade: "Noir",
    scarfNote: "Foulard ivoire et bleu",
    swatchHex: "#1C1917",
    price: siteConfig.productPrice,
    image: noirImg,
    alt: "Sac structuré Noir à poignée supérieure avec chaîne et foulard en soie ivoire et bleu",
    objectPosition: "76% 52%",
  },
  {
    id: "cognac-suede",
    shade: "Cognac Daim",
    scarfNote: "Foulard turquoise cachemire",
    swatchHex: "#9C6639",
    price: siteConfig.productPrice,
    image: cognacImg,
    alt: "Sac structuré Cognac Daim à poignée supérieure avec chaîne et foulard en soie turquoise",
    objectPosition: "77% 52%",
  },
  {
    id: "espresso-brown",
    shade: "Marron Chocolat",
    scarfNote: "Foulard sauge et terracotta",
    swatchHex: "#4D3426",
    price: siteConfig.productPrice,
    image: espressoImg,
    alt: "Sac structuré Marron Chocolat à poignée supérieure avec chaîne et foulard en soie sauge et terracotta",
    objectPosition: "75% 52%",
  },
];
