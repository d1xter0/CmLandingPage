import groupImg from "../../public/images/optimized/collection-hero.webp";
import sandImg from "../../public/images/optimized/sand-beige.webp";
import noirImg from "../../public/images/optimized/noir-black.webp";
import cognacImg from "../../public/images/optimized/cognac-suede.webp";
import espressoImg from "../../public/images/optimized/espresso-brown.webp";
import noirEmbosseImg from "../../public/images/optimized/noir-embosse.webp";
import monogramMarronImg from "../../public/images/optimized/monogram-marron.webp";
import grisPerleImg from "../../public/images/optimized/gris-perle.webp";
import bowlingBordeauxImg from "../../public/images/optimized/bowling-bordeaux.webp";
import bowlingNoirImg from "../../public/images/optimized/bowling-noir.webp";
import logoImg from "../../public/images/LogoNoBg.png";
import { siteConfig } from "@/lib/site";
import type { Product } from "@/types/product";

export const HERO_IMAGE = groupImg;
export const BRAND_LOGO = logoImg;

/**
 * Catalogue central des produits.
 * Pour ajouter un nouveau produit : ajoutez simplement un objet dans ce tableau
 * avec un `slug` unique (ex: "mini-cabas-cuir"). Sa page /produits/mini-cabas-cuir
 * sera générée automatiquement avec son propre formulaire de commande directe.
 */
export const PRODUCTS: Product[] = [
  {
    slug: "le-sac-foulard",
    name: "Le Sac Foulard",
    shortDescription:
      "Sac structuré à poignée supérieure avec chaîne à foulard en soie tressée et bandoulière amovible.",
    price: siteConfig.defaultPrice,
    category: "Sacs à main",
    badge: "Best-seller",
    heroImage: groupImg,
    heroAlt:
      "Collection complète de Le Sac Foulard en Beige Sable, Noir, Cognac Daim et Marron Chocolat",
    heroObjectPosition: "76% 50%",
    description: {
      heading: "Élégance structurée, pensée pour le quotidien",
      body: "Alliant allure intemporelle et finitions soignées, Le Sac Foulard se distingue par sa silhouette rigide qui garde toujours sa forme, sa chaîne habillée d'un foulard en soie tressée et ses détails dorés. Spacieux sans être encombrant, il accueille facilement téléphone, portefeuille, lunettes et essentiels — à la main comme en bandoulière.",
      highlights: [
        "Foulard en soie assorti et tressé sur chaîne dorée",
        "Porté main ou épaule grâce à sa bandoulière amovible",
        "Finitions soignées avec détails métalliques dorés et pieds de protection",
        "Livraison rapide dans les 58 wilayas · Paiement à la livraison",
      ],
    },
    variants: [
      {
        id: "sand-beige",
        shade: "Beige Sable",
        note: "Foulard en soie émeraude",
        swatchHex: "#C7B59B",
        image: sandImg,
        alt: "Sac structuré Beige Sable à poignée supérieure avec chaîne et foulard en soie émeraude",
        objectPosition: "76% 52%",
      },
      {
        id: "noir-black",
        shade: "Noir",
        note: "Foulard ivoire et bleu",
        swatchHex: "#1C1917",
        image: noirImg,
        alt: "Sac structuré Noir à poignée supérieure avec chaîne et foulard en soie ivoire et bleu",
        objectPosition: "76% 52%",
      },
      {
        id: "cognac-suede",
        shade: "Cognac Daim",
        note: "Foulard turquoise cachemire",
        swatchHex: "#9C6639",
        image: cognacImg,
        alt: "Sac structuré Cognac Daim à poignée supérieure avec chaîne et foulard en soie turquoise",
        objectPosition: "77% 52%",
      },
      {
        id: "espresso-brown",
        shade: "Marron Chocolat",
        note: "Foulard sauge et terracotta",
        swatchHex: "#4D3426",
        image: espressoImg,
        alt: "Sac structuré Marron Chocolat à poignée supérieure avec chaîne et foulard en soie sauge et terracotta",
        objectPosition: "75% 52%",
      },
      {
        id: "noir-embosse",
        shade: "Noir Embossé",
        note: "Foulard fuchsia et ivoire",
        swatchHex: "#262321",
        image: noirEmbosseImg,
        alt: "Sac structuré Noir Embossé à motifs monogramme avec chaîne et foulard fuchsia et ivoire",
        objectPosition: "50% 72%",
      },
      {
        id: "monogram-marron",
        shade: "Monogram Marron",
        note: "Foulard turquoise et fuchsia",
        swatchHex: "#694A35",
        image: monogramMarronImg,
        alt: "Sac structuré Monogram Marron avec chaîne et foulard en soie turquoise et fuchsia",
        objectPosition: "50% 72%",
      },
      {
        id: "gris-perle",
        shade: "Gris Perle",
        note: "Foulard fuchsia et ivoire",
        swatchHex: "#9A9A95",
        image: grisPerleImg,
        alt: "Sac structuré Gris Perle mat avec chaîne et foulard en soie fuchsia et ivoire",
        objectPosition: "50% 72%",
      },
    ],
  },
  {
    slug: "le-sac-bowling",
    name: "Le Sac Bowling H",
    shortDescription:
      "Sac bowling en cuir grainé à fermeture zippée, fermoir métallique doré H et poignées roulées confortables.",
    price: 2200,
    category: "Sacs à main",
    badge: "Nouveau",
    heroImage: bowlingBordeauxImg,
    heroAlt: "Le Sac Bowling H en cuir grainé Bordeaux avec fermoir doré",
    heroObjectPosition: "50% 72%",
    description: {
      heading: "Un format bowling chic, souple et structuré",
      body: "Le Sac Bowling H séduit par sa texture grainée élégante, sa ligne arrondie ultra-féminine et son fermoir central doré rehaussé d'une touche noire. Doté d'une fermeture zippée sécurisée et d'un anneau latéral pour bandoulière, il vous accompagne avec style du matin jusqu'au soir.",
      highlights: [
        "Matière grainée résistante au toucher souple et élégant",
        "Fermeture zippée sur le dessus pour garder vos affaires en sécurité",
        "Fermoir central doré signature et poignées roulées renforcées",
        "Livraison rapide dans les 58 wilayas · Paiement à la livraison",
      ],
    },
    variants: [
      {
        id: "bordeaux",
        shade: "Bordeaux",
        note: "Cuir grainé bordeaux",
        swatchHex: "#4E272A",
        image: bowlingBordeauxImg,
        alt: "Le Sac Bowling H en cuir grainé Bordeaux avec fermoir métallique H doré",
        objectPosition: "50% 72%",
      },
      {
        id: "noir",
        shade: "Noir",
        note: "Cuir grainé noir",
        swatchHex: "#1B1A19",
        image: bowlingNoirImg,
        alt: "Le Sac Bowling H en cuir grainé Noir avec fermoir métallique H doré",
        objectPosition: "50% 72%",
      },
    ],
  },
];

export const LOOKBOOK_ITEMS = [
  {
    id: "look-bordeaux",
    label: "Bowling Bordeaux",
    href: "/produits/le-sac-bowling",
    image: bowlingBordeauxImg,
    objectPosition: "50% 72%",
  },
  {
    id: "look-embosse",
    label: "Noir Embossé",
    href: "/produits/le-sac-foulard",
    image: noirEmbosseImg,
    objectPosition: "50% 72%",
  },
  {
    id: "look-monogram",
    label: "Monogram Marron",
    href: "/produits/le-sac-foulard",
    image: monogramMarronImg,
    objectPosition: "50% 72%",
  },
  {
    id: "look-gris",
    label: "Gris Perle",
    href: "/produits/le-sac-foulard",
    image: grisPerleImg,
    objectPosition: "50% 72%",
  },
  {
    id: "look-bowling-noir",
    label: "Bowling Noir",
    href: "/produits/le-sac-bowling",
    image: bowlingNoirImg,
    objectPosition: "50% 72%",
  },
] as const;

export function getAllProducts(): Product[] {
  return PRODUCTS;
}

export function getTotalVariantCount(): number {
  return PRODUCTS.reduce((sum, p) => sum + p.variants.length, 0);
}

export function getProductBySlug(slug: string): Product | undefined {
  return PRODUCTS.find((p) => p.slug === slug);
}

export function getRelatedProducts(currentSlug: string, limit = 3): Product[] {
  return PRODUCTS.filter((p) => p.slug !== currentSlug).slice(0, limit);
}
