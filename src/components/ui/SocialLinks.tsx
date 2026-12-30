import { siteConfig } from "@/lib/site";
import { cn } from "@/lib/utils";

interface SocialLinksProps {
  variant?: "icons" | "pills";
  className?: string;
}

const SOCIAL_ITEMS = [
  {
    id: "instagram",
    label: "Instagram",
    href: siteConfig.socials.instagram,
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4 shrink-0"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <circle cx="12" cy="12" r="4.5" />
        <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    id: "facebook",
    label: "Facebook",
    href: siteConfig.socials.facebook,
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4 shrink-0"
        aria-hidden="true"
      >
        <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
      </svg>
    ),
  },
  {
    id: "tiktok",
    label: "TikTok",
    href: siteConfig.socials.tiktok,
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4 shrink-0"
        aria-hidden="true"
      >
        <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
      </svg>
    ),
  },
].filter((item) => Boolean(item.href));

export function SocialLinks({
  variant = "icons",
  className,
}: SocialLinksProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-center",
        variant === "icons" ? "gap-3" : "flex-wrap gap-2",
        className
      )}
    >
      {SOCIAL_ITEMS.map((item) => (
        <a
          key={item.id}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={item.label}
          className={cn(
            "inline-flex items-center justify-center rounded-full border border-border text-foreground/85 transition-colors hover:border-accent hover:text-accent",
            variant === "icons"
              ? "h-10 w-10"
              : "h-10 gap-2 bg-background px-4 text-xs font-medium"
          )}
        >
          {item.icon}
          {variant === "pills" && <span>{item.label}</span>}
        </a>
      ))}
    </div>
  );
}
