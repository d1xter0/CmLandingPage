export const META_PIXEL_ID =
  process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "1183866247590691";

type FbqFn = (...args: unknown[]) => void;

declare global {
  interface Window {
    fbq?: FbqFn;
  }
}

export function trackPageView() {
  if (typeof window === "undefined" || typeof window.fbq !== "function") return;
  window.fbq("track", "PageView");
}

export function trackViewContent(params: {
  id: string;
  name: string;
  value: number;
  currency?: string;
}) {
  if (typeof window === "undefined" || typeof window.fbq !== "function") return;
  window.fbq("track", "ViewContent", {
    content_ids: [params.id],
    content_name: params.name,
    content_type: "product",
    value: params.value,
    currency: params.currency ?? "DZD",
  });
}

export function trackPurchase(params: {
  id: string;
  name: string;
  variant?: string;
  quantity: number;
  value: number;
  currency?: string;
}) {
  if (typeof window === "undefined" || typeof window.fbq !== "function") return;
  window.fbq("track", "Purchase", {
    content_ids: [params.id],
    content_name: params.variant
      ? `${params.name} - ${params.variant}`
      : params.name,
    content_type: "product",
    num_items: params.quantity,
    value: params.value,
    currency: params.currency ?? "DZD",
  });
}
