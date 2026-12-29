import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { StoreHeader } from "@/components/layout/StoreHeader";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { ProductOrderSection } from "@/components/sections/ProductOrderSection";
import { ProductCard } from "@/components/ui/ProductCard";
import {
  getAllProducts,
  getProductBySlug,
  getRelatedProducts,
} from "@/data/products";
import { formatPrice, siteConfig } from "@/lib/site";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return getAllProducts().map((product) => ({
    slug: product.slug,
  }));
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);

  if (!product) {
    return {
      title: "Produit introuvable",
    };
  }

  const ogImage = product.variants[0]?.image ?? product.heroImage;

  return {
    title: `${product.name} — ${formatPrice(product.price)}`,
    description: product.shortDescription,
    openGraph: {
      title: `${product.name} | ${siteConfig.name}`,
      description: product.shortDescription,
      type: "website",
      url: `${siteConfig.url.replace(/\/$/, "")}/produits/${product.slug}`,
      siteName: siteConfig.name,
      images: [
        {
          url: ogImage.src,
          width: ogImage.width,
          height: ogImage.height,
          alt: product.name,
        },
      ],
    },
  };
}

function ProductPageSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Chargement du produit"
      className="mx-auto max-w-6xl px-4 pt-4 pb-12 sm:px-8 sm:pt-6 sm:pb-20"
    >
      <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-12 lg:gap-x-12 items-start animate-pulse">
        <div className="lg:col-span-7">
          <div className="aspect-[4/3] w-full rounded-md bg-surface" />
          <div className="mt-3 grid grid-cols-4 gap-2 sm:gap-3">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="aspect-[4/3] rounded-md bg-surface" />
            ))}
          </div>
        </div>
        <div className="lg:col-span-5 h-[520px] rounded-md border border-border bg-surface/60" />
      </div>
    </section>
  );
}

async function ProductContent({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const related = getRelatedProducts(product.slug);

  return (
    <>
      <ProductOrderSection product={product} />

      {/* Autres produits (s'affiche automatiquement dès qu'il y a 2+ produits) */}
      {related.length > 0 && (
        <section className="border-t border-border bg-surface/40">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-8 sm:py-16">
            <div className="mb-8 flex items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-accent">
                  Collection
                </p>
                <h2 className="mt-1.5 font-serif text-3xl font-normal text-foreground">
                  Vous aimerez aussi
                </h2>
              </div>
              <Link
                href="/#catalogue"
                className="text-xs font-medium uppercase tracking-[0.16em] text-muted hover:text-foreground transition-colors"
              >
                Voir tout
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <ProductCard key={item.slug} product={item} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}

export default function ProductPage({ params }: ProductPageProps) {
  return (
    <>
      <StoreHeader ctaHref="#order" ctaLabel="Commander" />

      <main className="flex-1">
        {/* Fil d'Ariane compact */}
        <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-8 sm:pt-7">
          <Link
            href="/#catalogue"
            className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.16em] text-muted transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Tous les produits
          </Link>
        </div>

        <Suspense fallback={<ProductPageSkeleton />}>
          <ProductContent params={params} />
        </Suspense>
      </main>

      <StoreFooter />
    </>
  );
}
