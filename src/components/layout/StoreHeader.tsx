import Link from "next/link";
import { BrandLogo } from "@/components/ui/BrandLogo";

interface StoreHeaderProps {
  ctaHref?: string;
  ctaLabel?: string;
  preloadLogo?: boolean;
}

export function StoreHeader({
  ctaHref = "/#catalogue",
  ctaLabel = "Collection",
  preloadLogo = false,
}: StoreHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
          aria-label="Accueil CM"
        >
          <BrandLogo className="h-10" preload={preloadLogo} sizes="80px" />
        </Link>

        <nav className="flex items-center gap-5 sm:gap-7">
          <Link
            href="/#catalogue"
            className="hidden sm:inline text-xs font-medium uppercase tracking-[0.16em] text-muted transition-colors hover:text-foreground"
          >
            Nos sacs
          </Link>

          <Link
            href={ctaHref}
            className="inline-flex h-9 items-center justify-center rounded-full bg-foreground px-5 text-xs font-medium uppercase tracking-[0.16em] text-background transition-colors hover:bg-foreground/85"
          >
            {ctaLabel}
          </Link>
        </nav>
      </div>
    </header>
  );
}
