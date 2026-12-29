import { NextResponse } from "next/server";

interface OrderPayload {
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
      !body.name?.trim() ||
      !body.phone?.trim() ||
      !body.wilaya?.trim() ||
      !body.commune?.trim() ||
      !body.color?.trim()
    ) {
      return NextResponse.json(
        { ok: false, error: "Veuillez remplir tous les champs obligatoires." },
        { status: 400 }
      );
    }

    const quantity = Math.max(1, Number(body.quantity) || 1);
    const isOffice = body.deliveryMethod === "office";
    const deliveryPrice = isOffice ? 500 : 700;
    const subtotal = 3200 * quantity;

    const order = {
      createdAt: new Date().toISOString(),
      name: body.name.trim(),
      phone: body.phone.trim(),
      wilaya: body.wilaya.trim(),
      commune: body.commune.trim(),
      color: body.color.trim(),
      quantity,
      deliveryMethod: isOffice ? "Livraison au bureau" : "Livraison à domicile",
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
