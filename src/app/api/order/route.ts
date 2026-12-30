import { NextResponse, after } from "next/server";
import algeriaWilayas from "@/data/algeria-wilayas.json";
import { getProductBySlug } from "@/data/products";
import { siteConfig } from "@/lib/site";
import { hasFieldErrors, validateOrderFields } from "@/lib/validation";

interface WilayaEntry {
  code: string;
  name: string;
  communes: string[];
}

interface OrderPayload {
  productSlug: string;
  variantId?: string;
  name: string;
  phone: string;
  wilaya: string;
  commune: string;
  color: string;
  quantity: number;
  deliveryMethod: "home" | "office";
  website?: string; // honeypot
  elapsedMs?: number; // anti-bot minimum fill time
}

const WILAYAS = algeriaWilayas as WilayaEntry[];

// Lightweight best-effort duplicate guard for burst double-clicks on warm instances
const recentOrders = new Map<string, number>();
const DUPLICATE_WINDOW_MS = 5 * 60 * 1000;
const MIN_FILL_TIME_MS = 2000;

function isAllowedOrigin(req: Request): boolean {
  if (process.env.NODE_ENV !== "production") return true;

  const originHeader = req.headers.get("origin");
  const refererHeader = req.headers.get("referer");
  const source = originHeader ?? refererHeader;
  if (!source) return false;

  try {
    const sourceHost = new URL(source).host;
    const reqHost = req.headers.get("host") ?? "";
    const siteHost = new URL(siteConfig.url).host;
    return sourceHost === reqHost || sourceHost === siteHost;
  } catch {
    return false;
  }
}

function isDuplicateBurst(key: string): boolean {
  const now = Date.now();
  if (recentOrders.size > 500) {
    for (const [k, ts] of recentOrders) {
      if (now - ts > DUPLICATE_WINDOW_MS) recentOrders.delete(k);
    }
  }
  const prev = recentOrders.get(key);
  if (prev && now - prev < DUPLICATE_WINDOW_MS) {
    return true;
  }
  recentOrders.set(key, now);
  return false;
}

async function sendToGoogleSheet(
  scriptUrl: string,
  order: Record<string, unknown>
) {
  const payload = JSON.stringify(order);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(scriptUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: payload,
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        const text = await res.text();
        if (
          !text.includes("accounts.google.com") &&
          !text.includes("<!DOCTYPE html>")
        ) {
          return;
        }
        console.error("[order] Google Apps Script returned HTML/auth error");
        return;
      }
    } catch (err) {
      if (attempt === 1) {
        console.error("[order] Failed to sync order to Google Sheets:", err);
      }
    }
  }
}

export async function POST(req: Request) {
  try {
    if (!isAllowedOrigin(req)) {
      return NextResponse.json(
        { ok: false, error: "Origine non autorisée." },
        { status: 403 }
      );
    }

    const body = (await req.json()) as Partial<OrderPayload>;

    // Silent drop for bots (honeypot filled or submitted instantaneously)
    if (
      (typeof body.website === "string" && body.website.trim().length > 0) ||
      (typeof body.elapsedMs === "number" && body.elapsedMs < MIN_FILL_TIME_MS)
    ) {
      return NextResponse.json({ ok: true, mode: "filtered" });
    }

    const rawName = String(body.name ?? "");
    const rawPhone = String(body.phone ?? "");
    const rawWilaya = String(body.wilaya ?? "").trim();
    const rawCommune = String(body.commune ?? "").trim();

    const fieldErrors = validateOrderFields({
      name: rawName,
      phone: rawPhone,
      wilaya: rawWilaya,
      commune: rawCommune,
    });

    if (hasFieldErrors(fieldErrors)) {
      const firstError =
        fieldErrors.name ??
        fieldErrors.phone ??
        fieldErrors.wilaya ??
        fieldErrors.commune ??
        "Veuillez vérifier vos informations.";
      return NextResponse.json(
        { ok: false, error: firstError, fields: fieldErrors },
        { status: 400 }
      );
    }

    // Verify selected wilaya & commune match official Algeria list
    const wilayaEntry = WILAYAS.find(
      (w) => `${w.code} - ${w.name}` === rawWilaya
    );
    if (!wilayaEntry || !wilayaEntry.communes.includes(rawCommune)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Veuillez sélectionner une wilaya et une commune valides.",
        },
        { status: 400 }
      );
    }

    const product = getProductBySlug(String(body.productSlug ?? "").trim());
    if (!product) {
      return NextResponse.json(
        { ok: false, error: "Produit introuvable." },
        { status: 404 }
      );
    }

    const variant = body.variantId
      ? product.variants.find((v) => v.id === body.variantId)
      : product.variants.find((v) => v.shade === body.color?.trim());

    const unitPrice = variant?.price ?? product.price;
    const colorLabel = variant?.shade ?? body.color?.trim() ?? "Standard";
    const cleanPhone = rawPhone.replace(/\s+/g, "");
    const quantity = Math.max(
      1,
      Math.min(20, Math.floor(Number(body.quantity) || 1))
    );
    const isOffice = body.deliveryMethod === "office";
    const deliveryOption = isOffice
      ? siteConfig.delivery.office
      : siteConfig.delivery.home;
    const deliveryPrice = deliveryOption.price;
    const subtotal = unitPrice * quantity;

    const dupKey = `${cleanPhone}|${product.slug}|${colorLabel}`;
    if (isDuplicateBurst(dupKey)) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Cette commande vient déjà d'être enregistrée. Merci de patienter quelques minutes.",
        },
        { status: 429 }
      );
    }

    const order: Record<string, unknown> = {
      createdAt: new Date().toISOString(),
      product: product.name,
      productSlug: product.slug,
      name: rawName.trim(),
      phone: cleanPhone,
      wilaya: rawWilaya,
      commune: rawCommune,
      color: colorLabel,
      quantity,
      deliveryMethod: deliveryOption.label,
      deliveryPrice,
      subtotal,
      total: subtotal + deliveryPrice,
    };

    if (process.env.SHEET_SECRET) {
      order.secret = process.env.SHEET_SECRET;
    }

    const scriptUrl = process.env.GOOGLE_SCRIPT_URL;
    if (scriptUrl) {
      // Return HTTP 200 immediately so "Commande reçue" feels instant,
      // then sync to Google Sheets right after the response finishes.
      after(async () => {
        await sendToGoogleSheet(scriptUrl, order);
      });
      return NextResponse.json({ ok: true, mode: "queued", order });
    }

    return NextResponse.json({ ok: true, mode: "demo", order });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Requête invalide." },
      { status: 400 }
    );
  }
}
