import Image from "next/image";
import { ArrowDown } from "lucide-react";
import { HERO_IMAGE, PRODUCT_NAME } from "@/data/products";
import { formatPrice, siteConfig } from "@/lib/site";

export function HeroSection() {
  return (
    <section className="relative w-full bg-surface border-b border-border/70">
      <div className="relative mx-auto max-w-[1600px] overflow-hidden">
        {/* Image principale présentant la collection des 4 sacs */}
        <div className="relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-[21/9] w-full max-h-[720px]">
          <Image
            src={HERO_IMAGE}
            alt="Collection complète de Le Sac Foulard en Beige Sable, Noir, Cognac Daim et Marron Chocolat"
            fill
            preload
            fetchPriority="high"
            placeholder="blur"
            quality={92}
            sizes="100vw"
            className="object-cover object-[76%_50%] sm:object-[68%_48%] lg:object-[62%_46%]"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden sm:block bg-gradient-to-r from-[#f3ede3]/95 via-[#f3ede3]/55 via-36% to-transparent"
          />

          {/* Texte desktop sur l'espace libre à gauche */}
          <div className="relative z-10 hidden sm:flex h-full max-w-6xl mx-auto items-center px-8">
            <div className="max-w-md py-10">
              <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-accent">
                4 Couleurs · {formatPrice(siteConfig.productPrice)}
              </p>
              <h1 className="mt-3 font-serif text-4xl md:text-5xl lg:text-6xl font-normal leading-[1.05] text-foreground">
                {PRODUCT_NAME}
              </h1>
              <p className="mt-4 max-w-xs text-sm lg:text-[15px] leading-relaxed text-foreground/75">
                Sac structuré à poignée supérieure avec chaîne à foulard en soie
                tressée et bandoulière amovible.
              </p>
              <a
                href="#order"
                className="mt-7 inline-flex h-12 items-center gap-2 rounded-full bg-foreground px-7 text-xs font-medium uppercase tracking-[0.18em] text-background transition-colors hover:bg-foreground/85"
              >
                Commander
                <ArrowDown className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* Texte compact mobile sous la photo */}
        <div className="sm:hidden px-4 pt-5 pb-6 bg-background text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-accent">
            4 Couleurs · {formatPrice(siteConfig.productPrice)}
          </p>
          <h1 className="mt-1.5 font-serif text-[2.15rem] font-normal leading-[1.08] text-foreground">
            {PRODUCT_NAME}
          </h1>
          <p className="mx-auto mt-2 max-w-[300px] text-[13px] leading-relaxed text-muted">
            Sac structuré à poignée supérieure avec chaîne à foulard en soie
            tressée et bandoulière amovible.
          </p>
          <a
            href="#order"
            className="mt-4 inline-flex h-12 w-full max-w-xs items-center justify-center gap-2 rounded-full bg-foreground px-6 text-xs font-medium uppercase tracking-[0.16em] text-background transition-colors active:bg-foreground/85"
          >
            Choisir et commander
            <ArrowDown className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </section>
  );
}
