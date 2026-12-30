// Letters only (supports French accents & Arabic script) plus spaces
const NAME_CHARS_REGEX = /[^\p{L}\s]/gu;
const NAME_VALID_REGEX = /^[\p{L}\s]{2,}$/u;

// Algerian mobile numbers only: starts with 05, 06, or 07 and exactly 10 digits
const PHONE_VALID_REGEX = /^0[567]\d{8}$/;

export interface OrderFieldErrors {
  name?: string;
  phone?: string;
  wilaya?: string;
  commune?: string;
}

export function sanitizeNameInput(value: string): string {
  return value.replace(NAME_CHARS_REGEX, "").replace(/\s{2,}/g, " ");
}

export function sanitizePhoneInput(value: string): string {
  return value.replace(/\D/g, "").slice(0, 10);
}

export function validateOrderFields(fields: {
  name: string;
  phone: string;
  wilaya: string;
  commune: string;
}): OrderFieldErrors {
  const errors: OrderFieldErrors = {};
  const trimmedName = fields.name.trim();
  const cleanPhone = fields.phone.replace(/\s+/g, "");

  if (!trimmedName) {
    errors.name = "Le nom complet est obligatoire.";
  } else if (!NAME_VALID_REGEX.test(trimmedName)) {
    errors.name =
      "Le nom doit contenir uniquement des lettres (sans chiffres ni caractères spéciaux).";
  }

  if (!cleanPhone) {
    errors.phone = "Le numéro de téléphone est obligatoire.";
  } else if (!PHONE_VALID_REGEX.test(cleanPhone)) {
    errors.phone =
      "Le numéro doit commencer par 05, 06 ou 07 et contenir exactement 10 chiffres.";
  }

  if (!fields.wilaya.trim()) {
    errors.wilaya = "Veuillez sélectionner votre wilaya.";
  }

  if (!fields.commune.trim()) {
    errors.commune = "Veuillez sélectionner votre commune.";
  }

  return errors;
}

export function hasFieldErrors(errors: OrderFieldErrors): boolean {
  return Object.keys(errors).length > 0;
}
