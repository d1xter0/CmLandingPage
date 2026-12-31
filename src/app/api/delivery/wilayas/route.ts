import { NextResponse } from "next/server";
import {
  DELIVERY_CACHE_CONTROL,
  getWilayasWithTarifs,
} from "@/lib/delivery/ecomClient";

/**
 * GET /api/delivery/wilayas
 * Merges E-com API v2 GET /wilayas + GET /tarifs (+ /test account flags)
 * and caches the response for 24 hours on both server and CDN.
 */
export async function GET() {
  const result = await getWilayasWithTarifs();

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
