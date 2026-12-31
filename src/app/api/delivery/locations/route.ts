import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  DELIVERY_CACHE_CONTROL,
  getWilayaLocations,
} from "@/lib/delivery/ecomClient";
import { ECOM_CONSTRAINTS } from "@/lib/delivery/types";

/**
 * GET /api/delivery/locations?id_wilaya={1..58}
 * Fetches E-com API v2 communes (filtered to livrable === true) and stopdesks
 * in parallel, cached for 24 hours on both server and CDN.
 */
export async function GET(request: NextRequest) {
  const rawId = request.nextUrl.searchParams.get("id_wilaya")?.trim() ?? "";

  if (!/^\d+$/.test(rawId)) {
    return NextResponse.json(
      {
        ok: false,
        code: "id_wilaya_invalide",
        error: "Le paramètre id_wilaya doit être un entier entre 1 et 58.",
      },
      {
        status: 400,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  const idWilaya = Number(rawId);
  if (
    !Number.isInteger(idWilaya) ||
    idWilaya < ECOM_CONSTRAINTS.WILAYA_MIN ||
    idWilaya > ECOM_CONSTRAINTS.WILAYA_MAX
  ) {
    return NextResponse.json(
      {
        ok: false,
        code: "id_wilaya_invalide",
        error: "Le paramètre id_wilaya doit être un entier entre 1 et 58.",
      },
      {
        status: 400,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  const result = await getWilayaLocations(idWilaya);

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, code: result.code, error: result.error },
      {
        status: result.status,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  return NextResponse.json(result.data, {
    status: 200,
    headers: { "Cache-Control": DELIVERY_CACHE_CONTROL },
  });
}
