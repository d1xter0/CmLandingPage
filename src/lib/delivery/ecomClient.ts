import { cacheLife, cacheTag } from "next/cache";
import {
  ECOM_CONSTRAINTS,
  type DeliveryAccountFlags,
  type DeliveryCommune,
  type DeliveryLocationsResponse,
  type DeliveryResult,
  type DeliveryStopdesk,
  type DeliveryWilaya,
  type DeliveryWilayasResponse,
  type EcomAccountInfo,
  type EcomApiErrorBody,
  type EcomCommuneRaw,
  type EcomStopdeskRaw,
  type EcomTarifsRaw,
  type EcomWilayaRaw,
} from "./types";

/**
 * Server-only client for E-com Delivery API v2.
 * Never import this file from a "use client" module.
 *
 * Caching strategy (Next.js 16 with cacheComponents: true):
 * - Server memory cache via `'use cache'` + `cacheLife('days')` (24h revalidate).
 * - CDN/HTTP cache header on Route Handlers: `s-maxage=86400, stale-while-revalidate=3600`.
 * - Upstream errors use a 1-second expiry so failures are never cached for 24h.
 */

const DEFAULT_BASE_URL = "https://ecom-dz.com/api_v2";
const REQUEST_TIMEOUT_MS = 10_000;
const LOW_QUOTA_THRESHOLD = 5;

export const DELIVERY_CACHE_CONTROL =
  "public, s-maxage=86400, stale-while-revalidate=3600";

function getEcomConfig():
  | { ok: true; baseUrl: string; apiKey: string; apiToken: string }
  | { ok: false; status: number; code: string; error: string } {
  const baseUrl = (process.env.ECOM_API_BASE_URL ?? DEFAULT_BASE_URL)
    .trim()
    .replace(/\/+$/, "");
  const apiKey = process.env.ECOM_API_KEY?.trim() ?? "";
  const apiToken = process.env.ECOM_API_TOKEN?.trim() ?? "";

  if (!apiKey || !apiToken) {
    return {
      ok: false,
      status: 503,
      code: "identifiants_api_manquants",
      error:
        "Configuration de livraison manquante côté serveur (ECOM_API_KEY / ECOM_API_TOKEN).",
    };
  }

  return { ok: true, baseUrl, apiKey, apiToken };
}

function logRateLimitIfLow(endpoint: string, headers: Headers): void {
  const remainingMinRaw = headers.get("x-ratelimit-remaining-1min");
  if (!remainingMinRaw) return;
  const remainingMin = Number(remainingMinRaw);
  if (Number.isFinite(remainingMin) && remainingMin <= LOW_QUOTA_THRESHOLD) {
    const remainingHour = headers.get("x-ratelimit-remaining-1h") ?? "?";
    const remainingDay = headers.get("x-ratelimit-remaining-24h") ?? "?";
    console.warn(
      `[ecomClient] Low rate limit on ${endpoint}: 1min=${remainingMin}, 1h=${remainingHour}, 24h=${remainingDay}`
    );
  }
}

function extractApiError(body: unknown): { code?: string; message?: string } {
  if (!body || typeof body !== "object") return {};
  const typed = body as EcomApiErrorBody;
  const err = typed.error ?? typed.detail?.error;
  return {
    code: typeof err?.code === "string" ? err.code : undefined,
    message: typeof err?.message === "string" ? err.message : undefined,
  };
}

async function ecomGet<T>(path: string): Promise<DeliveryResult<T>> {
  const config = getEcomConfig();
  if (!config.ok) return config;

  const url = `${config.baseUrl}${path.startsWith("/") ? path : `/${path}`}`;

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "X-API-Key": config.apiKey,
        "X-API-Token": config.apiToken,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    logRateLimitIfLow(path, res.headers);

    if (!res.ok) {
      let parsed: unknown = null;
      try {
        parsed = await res.json();
      } catch {
        // Non-JSON error body
      }
      const { code, message } = extractApiError(parsed);

      if (res.status === 429) {
        return {
          ok: false,
          status: 429,
          code: code ?? "quota_depasse",
          error:
            message ??
            "Limite de requêtes atteinte vers le service de livraison. Réessayez dans un instant.",
        };
      }
      if (res.status === 401) {
        console.error("[ecomClient] Authentication failed (401):", code);
        return {
          ok: false,
          status: 502,
          code: code ?? "api_non_autorise",
          error:
            "Impossible de s'authentifier auprès du service de livraison.",
        };
      }

      return {
        ok: false,
        status: 502,
        code: code ?? `http_${res.status}`,
        error:
          message ??
          `Erreur du service de livraison (HTTP ${res.status}).`,
      };
    }

    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch (err) {
    console.error(`[ecomClient] Request failed for ${path}:`, err);
    return {
      ok: false,
      status: 503,
      code: "reseau_indisponible",
      error:
        "Le service de livraison est temporairement indisponible. Veuillez réessayer.",
    };
  }
}

export async function getWilayasWithTarifs(): Promise<
  DeliveryResult<DeliveryWilayasResponse>
> {
  "use cache";
  cacheTag("delivery-wilayas");

  const [wilayasRes, tarifsRes, accountRes] = await Promise.all([
    ecomGet<EcomWilayaRaw[]>("/wilayas"),
    ecomGet<EcomTarifsRaw>("/tarifs"),
    ecomGet<EcomAccountInfo>("/test"),
  ]);

  if (!wilayasRes.ok) {
    cacheLife({ stale: 0, revalidate: 0, expire: 1 });
    return wilayasRes;
  }
  if (!tarifsRes.ok) {
    cacheLife({ stale: 0, revalidate: 0, expire: 1 });
    return tarifsRes;
  }

  // Safe default if /test temporarily fails: enforce strictest account rules
  const account: DeliveryAccountFlags = accountRes.ok
    ? {
        stock: Boolean(accountRes.data.stock),
        colis_0da: Boolean(accountRes.data.colis_0da),
      }
    : { stock: false, colis_0da: false };

  const tarifsMap = new Map<number, { domicile: number; stopdesk: number }>();
  for (const t of tarifsRes.data.wilayas) {
    tarifsMap.set(t.wilaya, {
      domicile: Number.isFinite(t.domicile) ? t.domicile : 0,
      stopdesk: Number.isFinite(t.stopdesk) ? t.stopdesk : 0,
    });
  }

  const wilayas: DeliveryWilaya[] = wilayasRes.data
    .map((w) => {
      const tarif = tarifsMap.get(w.id);
      return {
        id: w.id,
        libelle: w.libelle,
        domicile: Boolean(w.domicile),
        stopdesk: Boolean(w.stopdesk),
        prix_domicile: tarif?.domicile ?? 0,
        prix_stopdesk: tarif?.stopdesk ?? 0,
      };
    })
    .sort((a, b) => a.id - b.id);

  // Cache for 24 hours (preset 'days': stale 5m, revalidate 24h, expire 7d)
  cacheLife("days");

  return {
    ok: true,
    data: {
      ok: true,
      account,
      fees: {
        service: Number.isFinite(tarifsRes.data.service)
          ? tarifsRes.data.service
          : 0,
        emballage: Number.isFinite(tarifsRes.data.emballage)
          ? tarifsRes.data.emballage
          : 0,
      },
      wilayas,
    },
  };
}

export async function getWilayaLocations(
  idWilaya: number
): Promise<DeliveryResult<DeliveryLocationsResponse>> {
  "use cache";
  cacheTag("delivery-locations", `delivery-wilaya-${idWilaya}`);

  if (
    !Number.isInteger(idWilaya) ||
    idWilaya < ECOM_CONSTRAINTS.WILAYA_MIN ||
    idWilaya > ECOM_CONSTRAINTS.WILAYA_MAX
  ) {
    cacheLife({ stale: 0, revalidate: 0, expire: 1 });
    return {
      ok: false,
      status: 400,
      code: "id_wilaya_invalide",
      error: "L'identifiant de wilaya doit être un entier entre 1 et 58.",
    };
  }

  const [communesRes, stopdesksRes] = await Promise.all([
    ecomGet<EcomCommuneRaw[]>(`/communes?id_wilaya=${idWilaya}`),
    ecomGet<EcomStopdeskRaw[]>(`/stopdesks?id_wilaya=${idWilaya}`),
  ]);

  if (!communesRes.ok) {
    cacheLife({ stale: 0, revalidate: 0, expire: 1 });
    return communesRes;
  }
  if (!stopdesksRes.ok) {
    cacheLife({ stale: 0, revalidate: 0, expire: 1 });
    return stopdesksRes;
  }

  const communes: DeliveryCommune[] = communesRes.data
    .filter((c): c is EcomCommuneRaw & { livrable: true } => c.livrable === true)
    .map((c) => ({
      id: c.id,
      id_wilaya: c.id_wilaya,
      commune: c.commune,
      code_postal: c.code_postal,
      livrable: true as const,
    }))
    .sort((a, b) => a.commune.localeCompare(b.commune, "fr"));

  const stopdesks: DeliveryStopdesk[] = stopdesksRes.data
    .map((s) => ({
      id: s.id,
      id_wilaya: s.id_wilaya,
      nom_bureau: s.nom_bureau,
      code_stopdesk: s.code_stopdesk,
      adresse: s.adresse ?? "",
      adresse_maps: s.adresse_maps ?? null,
      tel_contact: s.tel_contact ?? null,
      commune: s.commune ?? "",
    }))
    .sort((a, b) => a.nom_bureau.localeCompare(b.nom_bureau, "fr"));

  // Cache for 24 hours (preset 'days': stale 5m, revalidate 24h, expire 7d)
  cacheLife("days");

  return {
    ok: true,
    data: {
      ok: true,
      id_wilaya: idWilaya,
      communes,
      stopdesks,
    },
  };
}
