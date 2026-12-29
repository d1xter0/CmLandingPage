import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatPrice } from "@/lib/site";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/product";

interface ProductCardProps {
  product: Product;
  featured?: boolean;
}

export function ProductCard({ product, featured = false }: ProductCardProps) {
  const coverImage = product.variants[0]?.image ?? product.heroImage;
  const coverAlt = product.variants[0]?.alt ?? product.heroAlt;
  const coverPosition =
    product.variants[0]?.objectPosition ?? product.heroObjectPosition ?? "50% 50%";
  const href = `/produits/${product.slug}`;

  return (
    <article
      className={cn(
        "group overflow-hidden rounded-md border border-border bg-background transition-all hover:border-foreground/35 hover:shadow-sm",
        featured ? "grid grid-cols-1 lg:grid-cols-12" : "flex flex-col h-full"
      )}
    >
      <Link
        href={href}
        className={cn(
          "relative block overflow-hidden bg-surface",
          featured
            ? "aspect-[4/3] lg:col-span-7 lg:aspect-auto lg:min-h-[420px]"
            : "aspect-[4/3] w-full"
        )}
      >
        <Image
          src={coverImage}
          alt={coverAlt}
          fill
          placeholder="blur"
          quality={92}
          sizes={
            featured
              ? "(max-width: 1024px) 100vw, 660px"
              : "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 540px"
          }
          style={{ objectPosition: coverPosition }}
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />

        {product.badge && (
          <span className="absolute top-3.5 left-3.5 rounded-full bg-background/92 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-foreground backdrop-blur-sm">
            {product.badge}
          </span>
        )}
      </Link>

      <div
        className={cn(
          "flex flex-1 flex-col justify-between p-5 sm:p-6",
          featured && "lg:col-span-5 lg:p-10"
        )}
      >
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-accent">
            {product.category}
          </p>
          <Link href={href} className="block mt-1.5">
            <h3
              className={cn(
                "font-serif font-normal text-foreground leading-tight group-hover:text-accent transition-colors",
                featured ? "text-3xl sm:text-4xl" : "text-2xl sm:text-[1.9rem]"
              )}
            >
              {product.name}
            </h3>
          </Link>

          <p className="mt-2.5 text-sm leading-relaxed text-muted">
            {product.shortDescription}
          </p>

          {/* Aperçu des couleurs disponibles */}
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <div className="flex items-center -space-x-1">
              {product.variants.slice(0, 7).map((variant) => (
                <span
                  key={variant.id}
                  title={variant.shade}
                  className="inline-block h-4 w-4 rounded-full ring-2 ring-background"
                  style={{ backgroundColor: variant.swatchHex }}
                  aria-hidden="true"
                />
              ))}
            </div>
            <span className="text-xs text-muted">
              {product.variants.length}{" "}
              {product.variants.length > 1 ? "couleurs" : "couleur"}
            </span>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-4 border-t border-border pt-4">
          <p className="text-lg font-semibold text-foreground tabular-nums">
            {formatPrice(product.price)}
          </p>

          <Link
            href={href}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-foreground px-5 text-xs font-medium uppercase tracking-[0.15em] text-background transition-colors hover:bg-foreground/85"
          >
            Commander
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
