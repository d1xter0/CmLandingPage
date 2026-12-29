import { BrandLogo } from "@/components/ui/BrandLogo";
import { HeroSection } from "@/components/sections/HeroSection";
import { ProductOrderSection } from "@/components/sections/ProductOrderSection";
import { StoreFooter } from "@/components/layout/StoreFooter";

export default function HomePage() {
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <a
            href="#"
            className="flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
            aria-label="Accueil CM"
          >
            <BrandLogo className="h-10" preload sizes="80px" />
          </a>

          <a
            href="#order"
            className="rounded-full bg-foreground px-5 py-2 text-xs font-medium uppercase tracking-[0.16em] text-background transition-colors hover:bg-foreground/85"
          >
            Commander
          </a>
        </div>
      </header>

      <main className="flex-1">
        <HeroSection />
        <ProductOrderSection />
      </main>

      <StoreFooter />
    </>
  );
}
