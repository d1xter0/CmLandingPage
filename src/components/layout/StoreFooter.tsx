import Link from "next/link";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { SocialLinks } from "@/components/ui/SocialLinks";
import { siteConfig } from "@/lib/site";

export function StoreFooter() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-5 px-5 py-8 sm:flex-row sm:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
          aria-label="Accueil CM"
        >
          <BrandLogo className="h-9" sizes="72px" />
        </Link>

        <SocialLinks variant="icons" />

        <p className="text-xs text-muted">
          © 2026 {siteConfig.name}. Tous droits réservés.
        </p>
      </div>
    </footer>
  );
}
