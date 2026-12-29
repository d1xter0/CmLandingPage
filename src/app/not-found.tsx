import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StoreHeader } from "@/components/layout/StoreHeader";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { BrandLogo } from "@/components/ui/BrandLogo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <StoreHeader ctaHref="/#catalogue" ctaLabel="Collection" />

      <main className="flex flex-1 items-center justify-center px-5 py-20 text-center">
        <div className="max-w-md">
          <div className="flex justify-center">
            <BrandLogo className="h-20" sizes="140px" />
          </div>

          <p className="mt-6 text-[11px] font-medium uppercase tracking-[0.26em] text-accent">
            Erreur 404
          </p>
          <h1 className="mt-3 font-serif text-4xl sm:text-5xl font-normal leading-[1.08] text-foreground">
            Page introuvable
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            La page ou le produit que vous recherchez n&apos;existe pas ou a été
            déplacé. Retournez au catalogue pour découvrir nos modèles.
          </p>

          <Link
            href="/"
            className="mt-8 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-foreground px-7 text-xs font-medium uppercase tracking-[0.16em] text-background transition-colors hover:bg-foreground/85"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voir la collection
          </Link>
        </div>
      </main>

      <StoreFooter />
    </div>
  );
}
