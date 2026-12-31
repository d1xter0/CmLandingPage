import {
  ECOM_CONSTRAINTS,
  type CheckoutOrderInput,
  type DeliveryAccountFlags,
  type DeliveryCommune,
  type DeliveryStopdesk,
  type DeliveryWilaya,
  type EcomCreateColisPayload,
  type GoogleSheetOrderPayload,
  type OrderFieldErrors,
  type OrderValidationResult,
  type StopdeskFlag,
  type ValidatedDeliveryOrder,
} from "./types";

/**
 * Pure, isomorphic validation and mapping helpers for E-com Delivery API v2.
 * Safe to import in both Client Components and Server Route Handlers.
 */

// Letters only (supports French accents & Arabic script) plus spaces
const NAME_CHARS_REGEX = /[^\p{L}\s]/gu;
const NAME_VALID_REGEX = /^[\p{L}\s]{2,}$/u;

// Algerian mobile numbers: 05/06/07 + 8 digits
const MOBILE_DZ_REGEX = /^0[567]\d{8}$/;
// Algerian landline fallback for optional mobile_2: 02/03/04 + 7 digits
const LANDLINE_DZ_REGEX = /^0[2-4]\d{7}$/;

const EXTERNAL_ID_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const EXTERNAL_ID_VALID_REGEX = /^[A-Za-z0-9_-]{4,20}$/;

const BLOCKED_NAMES = new Set([
  "test",
  "testing",
  "azerty",
  "qwerty",
  "asdf",
  "asdfgh",
  "qsdf",
  "qsdfgh",
  "wxcv",
  "fake",
  "spam",
  "none",
  "null",
  "aaa",
  "bbb",
  "ccc",
  "xxx",
  "abc",
  "abcd",
  "abcde",
  "gfdg",
]);

export function sanitizeNameInput(value: string): string {
  return value
    .replace(NAME_CHARS_REGEX, "")
    .replace(/\s{2,}/g, " ")
    .slice(0, ECOM_CONSTRAINTS.NOM_COMPLET_MAX);
}

/**
 * Normalizes an Algerian phone number to canonical `0[567]XXXXXXXX` format:
 * - strips spaces, hyphens, dots, parentheses
 * - strips `+213`, `00213`, or leading `213` international prefix
 * - handles `+213 0770...` (removes duplicate 0) and `770123456` (prepends 0)
 */
export function normalizeAlgerianPhone(raw: string): string {
  const cleaned = raw.trim().replace(/[\s\-().]/g, "");
  if (!cleaned) return "";

  let digits = cleaned.replace(/[^\d+]/g, "");

  if (digits.startsWith("+213")) {
    digits = digits.slice(4);
  } else if (digits.startsWith("00213")) {
    digits = digits.slice(5);
  } else if (digits.startsWith("213") && digits.length >= 12) {
    digits = digits.slice(3);
  } else {
    digits = digits.replace(/\+/g, "");
  }

  digits = digits.replace(/\D/g, "");

  if (digits.length === 9 && /^[567]/.test(digits)) {
    return `0${digits}`;
  }
  if (digits.length === 11 && digits.startsWith("00")) {
    digits = digits.slice(1);
  }
  if (digits.length === 8 && /^[2-4]/.test(digits)) {
    return `0${digits}`;
  }

  return digits;
}

export function isFakePhone(phone: string): boolean {
  if (!MOBILE_DZ_REGEX.test(phone)) return false;
  const digits = phone.slice(2);
  if (/^(\d)\1{7}$/.test(digits)) return true;
  if (/^(\d\d)\1{3}$/.test(digits)) return true;
  if (
    digits === "12345678" ||
    digits === "87654321" ||
    digits === "01234567" ||
    digits === "98765432" ||
    digits === "12341234"
  ) {
    return true;
  }
  if (/(\d)\1{6,}/.test(phone)) return true;
  return false;
}

export function isSuspiciousName(name: string): boolean {
  const compact = name.trim().toLowerCase().replace(/\s+/g, "");
  if (BLOCKED_NAMES.has(compact)) return true;
  if (/(\p{L})\1{3,}/u.test(compact)) return true;
  return false;
}

/** Accent- and case-insensitive normalization for matching/searching communes. */
export function normalizeLookupText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Validates external map links before rendering them as clickable anchors. */
export function isSafeHttpUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/** Generates a unique external order ID (<= 20 chars), e.g. `CMD-261231-A7K9M`. */
export function generateExternalOrderId(now = new Date()): string {
  // Format YYMMDD in Algeria time (UTC+1, no DST)
  const algiers = new Date(now.getTime() + 60 * 60 * 1000);
  const yy = String(algiers.getUTCFullYear()).slice(-2);
  const mm = String(algiers.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(algiers.getUTCDate()).padStart(2, "0");

  const bytes = new Uint8Array(5);
  globalThis.crypto.getRandomValues(bytes);
  let suffix = "";
  for (let i = 0; i < bytes.length; i++) {
    suffix += EXTERNAL_ID_ALPHABET[bytes[i] % EXTERNAL_ID_ALPHABET.length];
  }

  return `CMD-${yy}${mm}${dd}-${suffix}`.slice(
    0,
    ECOM_CONSTRAINTS.ID_EXTERNE_MAX
  );
}

export function resolveExternalOrderId(candidate?: string): string {
  const trimmed = candidate?.trim() ?? "";
  if (trimmed && EXTERNAL_ID_VALID_REGEX.test(trimmed)) {
    return trimmed;
  }
  return generateExternalOrderId();
}

export function buildArticleLabel(
  productName: string,
  variantShade?: string
): string {
  const base = variantShade?.trim()
    ? `${productName.trim()} — ${variantShade.trim()}`
    : productName.trim();
  return base.slice(0, ECOM_CONSTRAINTS.ARTICLE_MAX);
}

export function buildRefArticle(
  productSlug: string,
  variantId?: string,
  explicitSku?: string
): string {
  const raw = explicitSku?.trim()
    ? explicitSku.trim()
    : variantId?.trim()
      ? `${productSlug}-${variantId}`
      : productSlug;
  return raw
    .replace(/[^A-Za-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .toUpperCase()
    .slice(0, ECOM_CONSTRAINTS.REF_ARTICLE_MAX);
}

export function computeDeliveryFee(
  wilaya: Pick<DeliveryWilaya, "prix_domicile" | "prix_stopdesk"> | null,
  stopdesk: StopdeskFlag
): number {
  if (!wilaya) return 0;
  return stopdesk === 1 ? wilaya.prix_stopdesk : wilaya.prix_domicile;
}

export function hasOrderFieldErrors(errors: OrderFieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

export interface ValidateOrderContext {
  wilaya: DeliveryWilaya | null;
  account?: DeliveryAccountFlags;
  communes?: DeliveryCommune[];
  stopdesks?: DeliveryStopdesk[];
}

export function validateCheckoutOrder(
  input: CheckoutOrderInput,
  context: ValidateOrderContext
): OrderValidationResult {
  const errors: OrderFieldErrors = {};
  const warnings: string[] = [];

  const nomComplet = input.nom_complet.trim().replace(/\s{2,}/g, " ");
  const mobile1 = normalizeAlgerianPhone(input.mobile_1);
  const rawMobile2 = (input.mobile_2 ?? "").trim();
  const mobile2 = rawMobile2 ? normalizeAlgerianPhone(rawMobile2) : "";
  const adresse = (input.adresse ?? "").trim();
  const noteFournisseur = (input.note_fournisseur ?? "").trim();
  const stopdesk: StopdeskFlag = input.stopdesk === 1 ? 1 : 0;
  const quantite = Math.floor(Number(input.quantite));
  const prixProduit = Number(input.prix_produit);
  const article = input.article.trim().slice(0, ECOM_CONSTRAINTS.ARTICLE_MAX);
  const refArticle = (input.ref_article ?? "")
    .trim()
    .slice(0, ECOM_CONSTRAINTS.REF_ARTICLE_MAX);

  // Customer name
  if (!nomComplet) {
    errors.nom_complet = "Le nom complet est obligatoire.";
  } else if (nomComplet.length > ECOM_CONSTRAINTS.NOM_COMPLET_MAX) {
    errors.nom_complet = `Maximum ${ECOM_CONSTRAINTS.NOM_COMPLET_MAX} caractères.`;
  } else if (!NAME_VALID_REGEX.test(nomComplet)) {
    errors.nom_complet =
      "Le nom doit contenir uniquement des lettres (sans chiffres ni symboles).";
  } else if (isSuspiciousName(nomComplet)) {
    errors.nom_complet = "Veuillez entrer votre vrai nom complet.";
  }

  // Primary phone (strict Algerian mobile 0[567]XXXXXXXX)
  if (!input.mobile_1.trim()) {
    errors.mobile_1 = "Le numéro de téléphone est obligatoire.";
  } else if (
    !MOBILE_DZ_REGEX.test(mobile1) ||
    mobile1.length > ECOM_CONSTRAINTS.MOBILE_MAX
  ) {
    errors.mobile_1 =
      "Format invalide. Utilisez un numéro 05, 06 ou 07 à 10 chiffres.";
  } else if (isFakePhone(mobile1)) {
    errors.mobile_1 = "Veuillez entrer un numéro de téléphone valide.";
  }

  // Secondary phone (optional, <= 25 chars)
  if (rawMobile2) {
    const validSecondary =
      mobile2.length <= ECOM_CONSTRAINTS.MOBILE_MAX &&
      (MOBILE_DZ_REGEX.test(mobile2) || LANDLINE_DZ_REGEX.test(mobile2));
    if (!validSecondary || (MOBILE_DZ_REGEX.test(mobile2) && isFakePhone(mobile2))) {
      errors.mobile_2 =
        "Numéro secondaire invalide (ex: 05/06/07 à 10 chiffres).";
    }
  }

  // Wilaya & delivery mode
  const { wilaya } = context;
  if (
    input.id_wilaya === null ||
    !Number.isInteger(input.id_wilaya) ||
    input.id_wilaya < ECOM_CONSTRAINTS.WILAYA_MIN ||
    input.id_wilaya > ECOM_CONSTRAINTS.WILAYA_MAX ||
    !wilaya
  ) {
    errors.id_wilaya = "Veuillez sélectionner votre wilaya.";
  } else if (!wilaya.domicile && !wilaya.stopdesk) {
    errors.id_wilaya =
      "Cette wilaya n'est actuellement pas desservie par notre transporteur.";
  } else if (stopdesk === 0 && !wilaya.domicile) {
    errors.stopdesk =
      "La livraison à domicile n'est pas disponible pour cette wilaya. Choisissez Stop Desk.";
  } else if (stopdesk === 1 && !wilaya.stopdesk) {
    errors.stopdesk =
      "Le Stop Desk n'est pas disponible pour cette wilaya. Choisissez À domicile.";
  }

  // Mode-specific location fields (mutually exclusive per E-com API v2)
  let commune = "";
  let codeStopdesk = "";
  let nomStopdesk = "";
  let finalAdresse = "";

  if (wilaya && !errors.id_wilaya && !errors.stopdesk) {
    if (stopdesk === 0) {
      const requestedCommune = (input.commune ?? "").trim();
      if (!requestedCommune) {
        errors.commune = "Veuillez sélectionner votre commune.";
      } else if (requestedCommune.length > ECOM_CONSTRAINTS.COMMUNE_MAX) {
        errors.commune = `La commune ne doit pas dépasser ${ECOM_CONSTRAINTS.COMMUNE_MAX} caractères.`;
      } else if (context.communes) {
        const needle = normalizeLookupText(requestedCommune);
        const match = context.communes.find(
          (c) => c.livrable === true && normalizeLookupText(c.commune) === needle
        );
        if (!match) {
          errors.commune =
            "Veuillez sélectionner une commune livrable de cette wilaya.";
        } else {
          // Keep official spelling returned by E-com API
          commune = match.commune.slice(0, ECOM_CONSTRAINTS.COMMUNE_MAX);
        }
      } else {
        commune = requestedCommune;
      }

      if (adresse.length > ECOM_CONSTRAINTS.ADRESSE_MAX) {
        errors.adresse = `L'adresse ne doit pas dépasser ${ECOM_CONSTRAINTS.ADRESSE_MAX} caractères.`;
      } else {
        finalAdresse = adresse;
      }
      // Clear stopdesk fields strictly in domicile mode
      codeStopdesk = "";
      nomStopdesk = "";
    } else {
      const requestedCode = (input.code_stopdesk ?? "").trim();
      if (!requestedCode) {
        errors.code_stopdesk = "Veuillez sélectionner un bureau Stop Desk.";
      } else if (requestedCode.length > ECOM_CONSTRAINTS.CODE_STOPDESK_MAX) {
        errors.code_stopdesk = `Code Stop Desk invalide (max ${ECOM_CONSTRAINTS.CODE_STOPDESK_MAX} caractères).`;
      } else if (context.stopdesks) {
        const match = context.stopdesks.find(
          (s) => s.code_stopdesk.toLowerCase() === requestedCode.toLowerCase()
        );
        if (!match) {
          errors.code_stopdesk =
            "Le bureau Stop Desk sélectionné n'appartient pas à cette wilaya.";
        } else {
          codeStopdesk = match.code_stopdesk.slice(
            0,
            ECOM_CONSTRAINTS.CODE_STOPDESK_MAX
          );
          nomStopdesk = match.nom_bureau;
        }
      } else {
        codeStopdesk = requestedCode;
      }
      // Clear commune & home address strictly in stopdesk mode
      commune = "";
      finalAdresse = "";
    }
  }

  // Quantity
  if (
    !Number.isInteger(quantite) ||
    quantite < ECOM_CONSTRAINTS.QUANTITE_MIN ||
    quantite > ECOM_CONSTRAINTS.QUANTITE_MAX
  ) {
    errors.quantite = `La quantité doit être comprise entre ${ECOM_CONSTRAINTS.QUANTITE_MIN} et ${ECOM_CONSTRAINTS.QUANTITE_MAX}.`;
  }

  // Optional supplier note
  if (noteFournisseur.length > ECOM_CONSTRAINTS.NOTE_MAX) {
    errors.note_fournisseur = `La note ne doit pas dépasser ${ECOM_CONSTRAINTS.NOTE_MAX} caractères.`;
  }

  // Pricing & API bounds
  const prixLivraison = computeDeliveryFee(wilaya, stopdesk);
  const safePrixProduit = Number.isFinite(prixProduit) && prixProduit >= 0 ? prixProduit : 0;
  const total = safePrixProduit + prixLivraison;
  const colis0daAllowed = context.account?.colis_0da ?? false;

  if (total > ECOM_CONSTRAINTS.TOTAL_MAX) {
    errors.total = `Le total dépasse le plafond autorisé de ${ECOM_CONSTRAINTS.TOTAL_MAX.toLocaleString("fr-FR")} DA.`;
  } else if (
    wilaya &&
    !errors.id_wilaya &&
    !errors.stopdesk &&
    !colis0daAllowed &&
    prixLivraison > 0 &&
    total < prixLivraison
  ) {
    // Per EcomAPI.md, the floor is always the non-doubled grid tariff for this wilaya & mode
    errors.total = `Le total minimum pour cette wilaya est de ${prixLivraison} DA.`;
  }

  if (total > ECOM_CONSTRAINTS.DOUBLE_TARIF_THRESHOLD && total <= ECOM_CONSTRAINTS.TOTAL_MAX) {
    warnings.push(
      "Au-delà de 100 000 DA, le transporteur applique un tarif de livraison doublé."
    );
  }

  if (hasOrderFieldErrors(errors) || !wilaya) {
    const firstError =
      errors.nom_complet ??
      errors.mobile_1 ??
      errors.mobile_2 ??
      errors.id_wilaya ??
      errors.stopdesk ??
      errors.commune ??
      errors.code_stopdesk ??
      errors.adresse ??
      errors.quantite ??
      errors.note_fournisseur ??
      errors.total ??
      "Veuillez vérifier les informations de votre commande.";
    return { ok: false, errors, firstError };
  }

  const order: ValidatedDeliveryOrder = {
    id_externe: resolveExternalOrderId(input.id_externe),
    nom_complet: nomComplet,
    mobile_1: mobile1,
    mobile_2: mobile2,
    id_wilaya: wilaya.id,
    wilaya_nom: wilaya.libelle,
    stopdesk,
    commune,
    code_stopdesk: codeStopdesk,
    adresse: finalAdresse,
    article,
    ref_article: refArticle,
    quantite,
    prix_produit: safePrixProduit,
    prix_livraison: prixLivraison,
    total,
    note_fournisseur: noteFournisseur,
    nom_stopdesk: nomStopdesk,
  };

  return { ok: true, order, warnings };
}

/**
 * Projects a validated order onto the exact 17-key JSON contract
 * expected by the Google Sheets Apps Script `doPost` webhook.
 */
export function mapToGoogleSheetPayload(
  order: ValidatedDeliveryOrder
): GoogleSheetOrderPayload {
  return {
    id_externe: order.id_externe,
    nom_complet: order.nom_complet,
    mobile_1: order.mobile_1,
    mobile_2: order.mobile_2,
    id_wilaya: order.id_wilaya,
    wilaya_nom: order.wilaya_nom,
    stopdesk: order.stopdesk,
    commune: order.stopdesk === 0 ? order.commune : "",
    code_stopdesk: order.stopdesk === 1 ? order.code_stopdesk : "",
    adresse: order.stopdesk === 0 ? order.adresse : "",
    article: order.article,
    ref_article: order.ref_article,
    quantite: order.quantite,
    prix_produit: order.prix_produit,
    prix_livraison: order.prix_livraison,
    total: order.total,
    note_fournisseur: order.note_fournisseur,
  };
}

/**
 * Future-ready mapper to POST /api_v2/colis (strictly omits unknown fields).
 * Swap Google Sheets for a backend calling E-com directly without touching UI.
 */
export function mapToEcomColisPayload(
  order: GoogleSheetOrderPayload,
  options?: { stock?: boolean; confirmee?: 0 | 1; echange?: 0 | 1 }
): EcomCreateColisPayload {
  const isStockAccount = options?.stock ?? false;

  const base: EcomCreateColisPayload = {
    nom_complet: order.nom_complet.slice(0, ECOM_CONSTRAINTS.NOM_COMPLET_MAX),
    mobile_1: order.mobile_1.slice(0, ECOM_CONSTRAINTS.MOBILE_MAX),
    mobile_2: order.mobile_2.slice(0, ECOM_CONSTRAINTS.MOBILE_MAX),
    id_wilaya: order.id_wilaya,
    adresse: order.stopdesk === 0 ? order.adresse.slice(0, ECOM_CONSTRAINTS.ADRESSE_MAX) : "",
    quantite: order.quantite,
    total: order.total,
    stopdesk: order.stopdesk,
    echange: options?.echange ?? 0,
    note_fournisseur: order.note_fournisseur.slice(0, ECOM_CONSTRAINTS.NOTE_MAX),
    id_externe: order.id_externe.slice(0, ECOM_CONSTRAINTS.ID_EXTERNE_MAX),
    confirmee: options?.confirmee ?? 0,
  };

  if (order.stopdesk === 1) {
    base.code_stopdesk = order.code_stopdesk.slice(0, ECOM_CONSTRAINTS.CODE_STOPDESK_MAX);
  } else {
    base.commune = order.commune.slice(0, ECOM_CONSTRAINTS.COMMUNE_MAX);
  }

  if (isStockAccount) {
    base.ref_article = order.ref_article.slice(0, ECOM_CONSTRAINTS.REF_ARTICLE_MAX);
  } else {
    base.article = order.article.slice(0, ECOM_CONSTRAINTS.ARTICLE_MAX);
  }

  return base;
}
