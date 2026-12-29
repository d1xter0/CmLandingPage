import { StoreHeader } from "@/components/layout/StoreHeader";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { HeroSection } from "@/components/sections/HeroSection";
import { CatalogSection } from "@/components/sections/CatalogSection";
import { getAllProducts } from "@/data/products";

export default function HomePage() {
  const products = getAllProducts();

  return (
    <>
      <StoreHeader ctaHref="#catalogue" ctaLabel="Collection" preloadLogo />

      <main className="flex-1">
        <HeroSection />
        <CatalogSection products={products} />
      </main>

      <StoreFooter />
    </>
  );
}
