/**
 * E-com Delivery API v2 — strict types, constraints, and normalized app contracts.
 *
 * Isolating these contracts keeps all UI components decoupled from the
 * transport layer (Google Sheets today, NestJS/Prisma or direct POST /colis later).
 */

export type StopdeskFlag = 0 | 1;

/** Hard constraints documented in EcomAPI.md (API v2.156). */
export const ECOM_CONSTRAINTS = {
  NOM_COMPLET_MIN: 1,
  NOM_COMPLET_MAX: 60,
  MOBILE_MAX: 25,
  WILAYA_MIN: 1,
  WILAYA_MAX: 58,
  COMMUNE_MAX: 50,
  CODE_STOPDESK_MAX: 10,
  ADRESSE_MAX: 100,
  ARTICLE_MAX: 255,
  REF_ARTICLE_MAX: 64,
  NOTE_MAX: 255,
  ID_EXTERNE_MAX: 20,
  QUANTITE_MIN: 1,
  QUANTITE_MAX: 20,
  TOTAL_MIN: 0,
  TOTAL_MAX: 150_000,
  /** Above 100 000 DA, carrier doubles the billed tariff (floor stays non-doubled). */
  DOUBLE_TARIF_THRESHOLD: 100_000,
} as const;

/* -------------------------------------------------------------------------- */
/* Raw E-com Delivery API v2 responses                                        */
/* -------------------------------------------------------------------------- */

export interface EcomAccountInfo {
  id_fournisseur: number;
  nom_fournisseur: string;
  stock: boolean;
  colis_0da: boolean;
}

export interface EcomWilayaRaw {
  id: number;
  libelle: string;
  domicile: boolean;
  stopdesk: boolean;
}

export interface EcomTarifWilayaRaw {
  wilaya: number;
  domicile: number;
  stopdesk: number;
  annuler: number;
}

export interface EcomTarifsRaw {
  id_fournisseur: number;
  service: number;
  emballage: number;
  wilayas: EcomTarifWilayaRaw[];
}

export interface EcomCommuneRaw {
  id: number;
  id_wilaya: number;
  commune: string;
  code_postal: number;
  livrable: boolean;
}

export interface EcomStopdeskRaw {
  id: number;
  id_wilaya: number;
  nom_bureau: string;
  code_stopdesk: string;
  adresse: string;
  adresse_maps: string | null;
  tel_contact: string | null;
  commune: string;
}

export interface EcomApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
  detail?: {
    error?: {
      code?: string;
      message?: string;
      details?: unknown;
    };
  };
}

/** Exact POST /api_v2/colis item shape (unknown fields are rejected with 422). */
export interface EcomCreateColisPayload {
  nom_complet: string;
  mobile_1: string;
  id_wilaya: number;
  commune?: string;
  code_stopdesk?: string;
  article?: string;
  ref_article?: string;
  mobile_2: string;
  adresse: string;
  quantite: number;
  total: number;
  stopdesk: StopdeskFlag;
  echange: 0 | 1;
  note_fournisseur: string;
  id_externe: string;
  confirmee: 0 | 1;
}

/* -------------------------------------------------------------------------- */
/* App-facing normalized reference models                                     */
/* -------------------------------------------------------------------------- */

export interface DeliveryAccountFlags {
  stock: boolean;
  colis_0da: boolean;
}

export interface DeliveryFees {
  service: number;
  emballage: number;
}

export interface DeliveryWilaya {
  id: number;
  libelle: string;
  domicile: boolean;
  stopdesk: boolean;
  prix_domicile: number;
  prix_stopdesk: number;
}

export interface DeliveryCommune {
  id: number;
  id_wilaya: number;
  commune: string;
  code_postal: number;
  livrable: true;
}

export interface DeliveryStopdesk {
  id: number;
  id_wilaya: number;
  nom_bureau: string;
  code_stopdesk: string;
  adresse: string;
  adresse_maps: string | null;
  tel_contact: string | null;
  commune: string;
}

export interface DeliveryWilayasResponse {
  ok: true;
  account: DeliveryAccountFlags;
  fees: DeliveryFees;
  wilayas: DeliveryWilaya[];
}

export interface DeliveryLocationsResponse {
  ok: true;
  id_wilaya: number;
  communes: DeliveryCommune[];
  stopdesks: DeliveryStopdesk[];
}

export type DeliveryResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; error: string };

/* -------------------------------------------------------------------------- */
/* Checkout, validation, and Google Sheets webhook contract                   */
/* -------------------------------------------------------------------------- */

export interface CheckoutOrderInput {
  id_externe?: string;
  nom_complet: string;
  mobile_1: string;
  mobile_2?: string;
  id_wilaya: number | null;
  stopdesk: StopdeskFlag;
  commune?: string;
  code_stopdesk?: string;
  adresse?: string;
  article: string;
  ref_article?: string;
  quantite: number;
  prix_produit: number;
  note_fournisseur?: string;
}

/**
 * Exact 17 keys sent to Google Sheets Apps Script doPost webhook.
 * Keep this flat and synchronized with the Sheet header row.
 */
export interface GoogleSheetOrderPayload {
  id_externe: string;
  nom_complet: string;
  mobile_1: string;
  mobile_2: string;
  id_wilaya: number;
  wilaya_nom: string;
  stopdesk: StopdeskFlag;
  commune: string;
  code_stopdesk: string;
  adresse: string;
  article: string;
  ref_article: string;
  quantite: number;
  prix_produit: number;
  prix_livraison: number;
  total: number;
  note_fournisseur: string;
}

export interface ValidatedDeliveryOrder extends GoogleSheetOrderPayload {
  nom_stopdesk: string;
}

export interface OrderFieldErrors {
  nom_complet?: string;
  mobile_1?: string;
  mobile_2?: string;
  id_wilaya?: string;
  stopdesk?: string;
  commune?: string;
  code_stopdesk?: string;
  adresse?: string;
  quantite?: string;
  note_fournisseur?: string;
  total?: string;
}

export type OrderValidationResult =
  | { ok: true; order: ValidatedDeliveryOrder; warnings: string[] }
  | { ok: false; errors: OrderFieldErrors; firstError: string };
