// Letters only (supports French accents & Arabic script) plus spaces
const NAME_CHARS_REGEX = /[^\p{L}\s]/gu;
const NAME_VALID_REGEX = /^[\p{L}\s]{2,}$/u;

// Algerian mobile numbers only: starts with 05, 06, or 07 and exactly 10 digits
const PHONE_VALID_REGEX = /^0[567]\d{8}$/;

// Obvious junk/test names (lowercased, spaces stripped)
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

export function isFakePhone(phone: string): boolean {
  const digits = phone.slice(2); // last 8 digits after 05/06/07
  if (/^(\d)\1{7}$/.test(digits)) return true; // e.g. 0555555555, 0600000000
  if (/^(\d\d)\1{3}$/.test(digits)) return true; // e.g. 0512121212
  if (
    digits === "12345678" ||
    digits === "87654321" ||
    digits === "01234567" ||
    digits === "98765432" ||
    digits === "12341234"
  ) {
    return true;
  }
  // 7+ identical digits in a row anywhere in the full 10-digit number
  if (/(\d)\1{6,}/.test(phone)) return true;
  return false;
}

export function isSuspiciousName(name: string): boolean {
  const compact = name.trim().toLowerCase().replace(/\s+/g, "");
  if (BLOCKED_NAMES.has(compact)) return true;
  // 4+ identical letters in a row (e.g. "aaaa", "hhhh")
  if (/(\p{L})\1{3,}/u.test(compact)) return true;
  return false;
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
  } else if (isSuspiciousName(trimmedName)) {
    errors.name = "Veuillez entrer votre vrai nom complet.";
  }

  if (!cleanPhone) {
    errors.phone = "Le numéro de téléphone est obligatoire.";
  } else if (!PHONE_VALID_REGEX.test(cleanPhone)) {
    errors.phone =
      "Le numéro doit commencer par 05, 06 ou 07 et contenir exactement 10 chiffres.";
  } else if (isFakePhone(cleanPhone)) {
    errors.phone = "Veuillez entrer un numéro de téléphone valide.";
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
