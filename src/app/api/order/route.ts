import { NextResponse, after } from "next/server";
import { getProductBySlug } from "@/data/products";
import {
  getWilayaLocations,
  getWilayasWithTarifs,
} from "@/lib/delivery/ecomClient";
import {
  buildArticleLabel,
  buildRefArticle,
  mapToGoogleSheetPayload,
  validateCheckoutOrder,
} from "@/lib/delivery/orderMapper";
import {
  ECOM_CONSTRAINTS,
  type StopdeskFlag,
} from "@/lib/delivery/types";
import { siteConfig } from "@/lib/site";

interface OrderRequestBody {
  productSlug: string;
  variantId?: string;
  id_externe?: string;
  nom_complet: string;
  mobile_1: string;
  mobile_2?: string;
  id_wilaya: number;
  stopdesk: StopdeskFlag;
  commune?: string;
  code_stopdesk?: string;
  adresse?: string;
  quantite: number;
  note_fournisseur?: string;
  website?: string; // honeypot
  elapsedMs?: number; // anti-bot minimum fill time
}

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
  payloadObj: Record<string, unknown>
): Promise<void> {
  const payload = JSON.stringify(payloadObj);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(scriptUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: payload,
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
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

    const body = (await req.json()) as Partial<OrderRequestBody>;

    // Silent drop for bots (honeypot filled or submitted instantaneously)
    if (
      (typeof body.website === "string" && body.website.trim().length > 0) ||
      (typeof body.elapsedMs === "number" && body.elapsedMs < MIN_FILL_TIME_MS)
    ) {
      return NextResponse.json({ ok: true, mode: "filtered" });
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
      : product.variants[0];

    const unitPrice = variant?.price ?? product.price;
    const rawQty = Number(body.quantite);
    const quantite = Number.isFinite(rawQty) ? Math.floor(rawQty) : 1;
    const prixProduit = unitPrice * Math.max(0, quantite);

    const rawWilayaId = Number(body.id_wilaya);
    const idWilaya =
      Number.isInteger(rawWilayaId) &&
      rawWilayaId >= ECOM_CONSTRAINTS.WILAYA_MIN &&
      rawWilayaId <= ECOM_CONSTRAINTS.WILAYA_MAX
        ? rawWilayaId
        : null;

    if (idWilaya === null) {
      return NextResponse.json(
        {
          ok: false,
          error: "Veuillez sélectionner votre wilaya.",
          fields: { id_wilaya: "Veuillez sélectionner votre wilaya." },
        },
        { status: 400 }
      );
    }

    // Fetch 24h-cached E-com reference data to verify prices & locations server-side
    const [wilayasResult, locationsResult] = await Promise.all([
      getWilayasWithTarifs(),
      getWilayaLocations(idWilaya),
    ]);

    if (!wilayasResult.ok) {
      return NextResponse.json(
        { ok: false, error: wilayasResult.error },
        { status: wilayasResult.status }
      );
    }
    if (!locationsResult.ok) {
      return NextResponse.json(
        { ok: false, error: locationsResult.error },
        { status: locationsResult.status }
      );
    }

    const wilaya =
      wilayasResult.data.wilayas.find((w) => w.id === idWilaya) ?? null;

    const validation = validateCheckoutOrder(
      {
        id_externe:
          typeof body.id_externe === "string" ? body.id_externe : undefined,
        nom_complet: String(body.nom_complet ?? ""),
        mobile_1: String(body.mobile_1 ?? ""),
        mobile_2:
          typeof body.mobile_2 === "string" ? body.mobile_2 : undefined,
        id_wilaya: idWilaya,
        stopdesk: body.stopdesk === 1 ? 1 : 0,
        commune: typeof body.commune === "string" ? body.commune : undefined,
        code_stopdesk:
          typeof body.code_stopdesk === "string"
            ? body.code_stopdesk
            : undefined,
        adresse: typeof body.adresse === "string" ? body.adresse : undefined,
        article: buildArticleLabel(product.name, variant?.shade),
        ref_article: buildRefArticle(product.slug, variant?.id),
        quantite,
        prix_produit: prixProduit,
        note_fournisseur:
          typeof body.note_fournisseur === "string"
            ? body.note_fournisseur
            : undefined,
      },
      {
        wilaya,
        account: wilayasResult.data.account,
        communes: locationsResult.data.communes,
        stopdesks: locationsResult.data.stopdesks,
      }
    );

    if (!validation.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: validation.firstError,
          fields: validation.errors,
        },
        { status: 400 }
      );
    }

    const { order } = validation;
    const dupKey = `${order.mobile_1}|${order.ref_article}`;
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

    // Exact 17-key contract for Google Sheets Apps Script doPost
    const sheetPayload = mapToGoogleSheetPayload(order);
    const webhookBody: Record<string, unknown> = { ...sheetPayload };

    if (process.env.SHEET_SECRET) {
      webhookBody.secret = process.env.SHEET_SECRET;
    }

    const scriptUrl =
      process.env.GOOGLE_SCRIPT_URL?.trim() ||
      process.env.NEXT_PUBLIC_SHEET_WEBHOOK_URL?.trim();

    if (scriptUrl) {
      // Return HTTP 200 immediately so confirmation feels instant,
      // then sync the validated 17-key payload to Google Sheets right after.
      after(async () => {
        await sendToGoogleSheet(scriptUrl, webhookBody);
      });
      return NextResponse.json({
        ok: true,
        mode: "queued",
        id_externe: order.id_externe,
        order,
      });
    }

    return NextResponse.json({
      ok: true,
      mode: "demo",
      id_externe: order.id_externe,
      order,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Requête invalide." },
      { status: 400 }
    );
  }
}
