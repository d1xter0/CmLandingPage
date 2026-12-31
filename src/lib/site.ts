export const siteConfig = {
  name: "CM",
  tagline: "Boutique de sacs signature",
  title: "CM — Sacs à main & Collection",
  description:
    "Découvrez notre collection de sacs à main élégants. Commande directe sans panier avec livraison rapide dans les 58 wilayas d'Algérie, à domicile ou en stop desk selon le tarif de votre wilaya.",
  url: "https://cmluxesac.vercel.app/",
  currency: "DA",
  defaultPrice: 2800,
  delivery: {
    home: { id: "home", label: "Livraison à domicile", price: 700 },
    office: { id: "office", label: "Livraison au bureau", price: 500 },
  },
  socials: {
    instagram: "https://www.instagram.com/cm_luxe_sac/",
    facebook: "https://www.facebook.com/cmluxesac/",
    tiktok: "https://tiktok.com/@cmluxesac0",
  },
} as const;

export function formatPrice(amount: number): string {
  return `${amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} ${siteConfig.currency}`;
}
