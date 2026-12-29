export const siteConfig = {
  name: "CM",
  tagline: "Sac à main signature",
  title: "CM — Le Sac Foulard",
  description:
    "Commandez Le Sac Foulard en quatre couleurs intemporelles. Livraison rapide dans les 58 wilayas d'Algérie — à domicile 700 DA ou au bureau 500 DA.",
  url: "https://cmluxesac.vercel.app/",
  currency: "DA",
  productPrice: 3200,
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
