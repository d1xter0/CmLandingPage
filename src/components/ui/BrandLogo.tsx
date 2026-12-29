import Image from "next/image";
import { BRAND_LOGO } from "@/data/products";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  /** Height in Tailwind classes, e.g. "h-10" or "h-16" */
  className?: string;
  /** Preload when rendered above the fold */
  preload?: boolean;
  /** Render pixel width hint for Next.js optimizer */
  sizes?: string;
}

/**
 * Displays public/images/LogoNoBg.png cropped tightly to the gold CM monogram
 * mark (source 1080x1080, mark bounds x=354..725, y=273..770) without altering
 * the original asset file.
 */
export function BrandLogo({
  className,
  preload = false,
  sizes = "120px",
}: BrandLogoProps) {
  return (
    <span
      className={cn(
        "relative inline-block aspect-[371/497] overflow-hidden align-middle shrink-0",
        className
      )}
    >
      <Image
        src={BRAND_LOGO}
        alt="Logo monogramme CM"
        width={1080}
        height={1080}
        sizes={sizes}
        preload={preload}
        quality={92}
        className="absolute max-w-none select-none pointer-events-none"
        style={{
          width: "291.11%",
          height: "217.3%",
          left: "-95.42%",
          top: "-54.93%",
        }}
      />
    </span>
  );
}
