import Image from "next/image";
import { ArrowDown } from "lucide-react";
import {
  HERO_IMAGE,
  getAllProducts,
  getTotalVariantCount,
} from "@/data/products";

export function HeroSection() {
  const modelCount = getAllProducts().length;
  const colorCount = getTotalVariantCount();

  return (
    <section className="relative w-full bg-surface border-b border-border/70">
      <div className="relative mx-auto max-w-[1600px] overflow-hidden">
        <div className="relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-[21/9] w-full max-h-[660px]">
          <Image
            src={HERO_IMAGE}
            alt="Collection de sacs CM en Beige Sable, Noir, Cognac Daim et Marron Chocolat"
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
            className="pointer-events-none absolute inset-0 hidden sm:block bg-gradient-to-r from-[#f3ede3]/95 via-[#f3ede3]/60 via-38% to-transparent"
          />

          <div className="relative z-10 hidden sm:flex h-full max-w-6xl mx-auto items-center px-8">
            <div className="max-w-md py-10">
              <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-accent">
                CM Luxe Sac · Algérie
              </p>
              <h1 className="mt-3 font-serif text-4xl md:text-5xl lg:text-6xl font-normal leading-[1.04] text-foreground">
                L&apos;élégance au quotidien
              </h1>
              <p className="mt-4 max-w-xs text-sm lg:text-[15px] leading-relaxed text-foreground/75">
                Des sacs structurés aux finitions dorées. Commande directe sans
                panier, livrée chez vous partout en Algérie.
              </p>

              <div className="mt-6 flex items-center gap-5">
                <a
                  href="#catalogue"
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-foreground px-7 text-xs font-medium uppercase tracking-[0.18em] text-background transition-colors hover:bg-foreground/85"
                >
                  Voir la collection
                  <ArrowDown className="h-3.5 w-3.5" />
                </a>
              </div>

              <div className="mt-7 flex items-center gap-5 text-[11px] font-medium uppercase tracking-[0.16em] text-foreground/70">
                <span>{modelCount} modèles</span>
                <span className="h-1 w-1 rounded-full bg-accent" aria-hidden="true" />
                <span>{colorCount} coloris</span>
                <span className="h-1 w-1 rounded-full bg-accent" aria-hidden="true" />
                <span>58 wilayas</span>
              </div>
            </div>
          </div>
        </div>

        {/* Version mobile compacte et centrée sous l'image */}
        <div className="sm:hidden px-4 pt-5 pb-6 bg-background text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-accent">
            {modelCount} modèles · {colorCount} coloris · 58 wilayas
          </p>
          <h1 className="mt-1.5 font-serif text-[2.2rem] font-normal leading-[1.08] text-foreground">
            L&apos;élégance au quotidien
          </h1>
          <p className="mx-auto mt-2 max-w-[300px] text-[13px] leading-relaxed text-muted">
            Des sacs structurés aux finitions dorées. Commande directe sans
            panier, paiement à la livraison.
          </p>
          <a
            href="#catalogue"
            className="mt-4 inline-flex h-12 w-full max-w-xs items-center justify-center gap-2 rounded-full bg-foreground px-6 text-xs font-medium uppercase tracking-[0.16em] text-background transition-colors active:bg-foreground/85"
          >
            Voir la collection
            <ArrowDown className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </section>
  );
}
