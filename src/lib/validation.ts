/**
 * Shared validation helpers re-exported from the delivery adapter layer
 * so legacy imports continue working without duplicating validation rules.
 */
export {
  hasOrderFieldErrors as hasFieldErrors,
  isFakePhone,
  isSuspiciousName,
  normalizeAlgerianPhone,
  sanitizeNameInput,
} from "@/lib/delivery/orderMapper";
export type { OrderFieldErrors } from "@/lib/delivery/types";

export function sanitizePhoneInput(value: string): string {
  // Allow pasting international format (+213 / 00213) and spaces cleanly
  return value.replace(/[^\d+\s\-()]/g, "").slice(0, 20);
}
