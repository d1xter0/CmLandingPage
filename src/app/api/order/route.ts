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
}

const WILAYAS = algeriaWilayas as WilayaEntry[];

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
    const body = (await req.json()) as Partial<OrderPayload>;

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

    const order = {
      createdAt: new Date().toISOString(),
      product: product.name,
      productSlug: product.slug,
      name: rawName.trim(),
      phone: rawPhone.replace(/\s+/g, ""),
      wilaya: rawWilaya,
      commune: rawCommune,
      color: colorLabel,
      quantity,
      deliveryMethod: deliveryOption.label,
      deliveryPrice,
      subtotal,
      total: subtotal + deliveryPrice,
    };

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
