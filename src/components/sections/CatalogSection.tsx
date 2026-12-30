import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ProductCard } from "@/components/ui/ProductCard";
import { LOOKBOOK_ITEMS } from "@/data/products";
import { siteConfig } from "@/lib/site";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/product";

interface CatalogSectionProps {
  products: Product[];
}

export function CatalogSection({ products }: CatalogSectionProps) {
  const isSingle = products.length === 1;
  const isTwo = products.length === 2;

  return (
    <>
      <section
        id="catalogue"
        className="mx-auto max-w-6xl px-4 py-12 sm:px-8 sm:py-20 scroll-mt-16"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between border-b border-border pb-6">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-accent">
              Catalogue
            </p>
            <h2 className="mt-2 font-serif text-3xl sm:text-4xl lg:text-[2.75rem] font-normal text-foreground leading-tight">
              Nos modèles
            </h2>
          </div>
          <p className="text-sm text-muted">
            Choisissez un modèle pour sélectionner votre couleur et commander en
            1 clic
          </p>
        </div>

        {isSingle ? (
          <div className="mt-8 sm:mt-10">
            <ProductCard product={products[0]} featured />
          </div>
        ) : (
          <div
            className={cn(
              "mt-8 grid grid-cols-1 gap-6 sm:mt-10 sm:gap-8",
              isTwo ? "md:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"
            )}
          >
            {products.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Aperçu visuel des nouveautés & coloris */}
      <section className="border-y border-border/80 bg-surface/45">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-8 sm:py-16">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-accent">
                Nouveautés
              </p>
              <h2 className="mt-1.5 font-serif text-3xl sm:text-4xl font-normal text-foreground">
                Les dernières teintes ajoutées
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-muted">
              Touchez un modèle pour voir tous les détails et commander
            </p>
          </div>

          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 sm:gap-4">
            {LOOKBOOK_ITEMS.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="group relative overflow-hidden rounded-md border border-border bg-background transition-colors hover:border-foreground/40"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface">
                  <Image
                    src={item.image}
                    alt={item.label}
                    fill
                    quality={85}
                    sizes="(max-width: 640px) 48vw, (max-width: 1024px) 32vw, 210px"
                    style={{ objectPosition: item.objectPosition }}
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <span className="truncate text-xs font-medium text-foreground">
                    {item.label}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted group-hover:text-accent transition-colors" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Invitation réseaux sociaux */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-14">
        <div className="flex flex-col items-center justify-between gap-4 rounded-md border border-border bg-surface/50 px-5 py-6 text-center sm:flex-row sm:px-8 sm:text-left">
          <div>
            <p className="font-serif text-2xl font-normal text-foreground">
              Suivez nos arrivages
            </p>
            <p className="mt-1 text-xs sm:text-sm text-muted">
              Nouveaux modèles et coloris partagés chaque semaine sur nos
              réseaux.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <a
              href={siteConfig.socials.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center rounded-full border border-border bg-background px-4 text-xs font-medium uppercase tracking-[0.14em] text-foreground transition-colors hover:border-foreground"
            >
              Instagram
            </a>
            <a
              href={siteConfig.socials.facebook}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center rounded-full border border-border bg-background px-4 text-xs font-medium uppercase tracking-[0.14em] text-foreground transition-colors hover:border-foreground"
            >
              Facebook
            </a>
            {siteConfig.socials.tiktok && (
              <a
                href={siteConfig.socials.tiktok}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center rounded-full border border-border bg-background px-4 text-xs font-medium uppercase tracking-[0.14em] text-foreground transition-colors hover:border-foreground"
              >
                TikTok
              </a>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
