import { NextResponse } from "next/server";
import { getProductBySlug } from "@/data/products";
import { siteConfig } from "@/lib/site";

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

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Partial<OrderPayload>;

    if (
      !body.productSlug?.trim() ||
      !body.name?.trim() ||
      !body.phone?.trim() ||
      !body.wilaya?.trim() ||
      !body.commune?.trim()
    ) {
      return NextResponse.json(
        { ok: false, error: "Veuillez remplir tous les champs obligatoires." },
        { status: 400 }
      );
    }

    const phoneDigits = body.phone.replace(/\D/g, "");
    if (phoneDigits.length < 8 || phoneDigits.length > 15) {
      return NextResponse.json(
        {
          ok: false,
          error: "Veuillez entrer un numéro de téléphone valide.",
        },
        { status: 400 }
      );
    }

    const product = getProductBySlug(body.productSlug.trim());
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
    const quantity = Math.max(1, Math.min(20, Math.floor(Number(body.quantity) || 1)));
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
      name: body.name.trim(),
      phone: body.phone.trim(),
      wilaya: body.wilaya.trim(),
      commune: body.commune.trim(),
      color: colorLabel,
      quantity,
      deliveryMethod: deliveryOption.label,
      deliveryPrice,
      subtotal,
      total: subtotal + deliveryPrice,
    };

    const scriptUrl = process.env.GOOGLE_SCRIPT_URL;
    if (scriptUrl) {
      const res = await fetch(scriptUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(order),
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });

      const text = await res.text();
      if (!res.ok) {
        return NextResponse.json(
          {
            ok: false,
            error: "Impossible d'enregistrer la commande. Veuillez réessayer.",
          },
          { status: 502 }
        );
      }

      if (
        text.includes("accounts.google.com") ||
        text.includes("<!DOCTYPE html>")
      ) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Erreur de permission Google Sheet. Vérifiez que l'accès est défini sur Tout le monde.",
          },
          { status: 502 }
        );
      }

      return NextResponse.json({ ok: true, mode: "sheet", order });
    }

    return NextResponse.json({ ok: true, mode: "demo", order });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Requête invalide." },
      { status: 400 }
    );
  }
}
