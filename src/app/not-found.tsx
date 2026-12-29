import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { StoreFooter } from "@/components/layout/StoreFooter";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border/70 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
            aria-label="Accueil CM"
          >
            <BrandLogo className="h-10" sizes="80px" />
          </Link>

          <Link
            href="/#order"
            className="rounded-full bg-foreground px-5 py-2 text-xs font-medium uppercase tracking-[0.16em] text-background transition-colors hover:bg-foreground/85"
          >
            Commander
          </Link>
        </div>
      </header>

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
            La page que vous recherchez n&apos;existe pas ou a été déplacée.
            Retournez à l&apos;accueil pour découvrir Le Sac Foulard.
          </p>

          <Link
            href="/"
            className="mt-8 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-foreground px-7 text-xs font-medium uppercase tracking-[0.16em] text-background transition-colors hover:bg-foreground/85"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour à l&apos;accueil
          </Link>
        </div>
      </main>

      <StoreFooter />
    </div>
  );
}
