/**
 * Normalización de teléfonos a formato internacional (solo dígitos)
 * listo para enlaces https://wa.me/<numero>
 */

export interface NormalizedPhoneResult {
  normalizedPhone: string | null;
  hasWhatsApp: boolean;
}

export function normalizePhoneForWhatsApp(
  rawPhone: string | null | undefined,
  defaultCountryCode = "54"
): NormalizedPhoneResult {
  if (!rawPhone) {
    return { normalizedPhone: null, hasWhatsApp: false };
  }

  // Conservar solo dígitos
  let digits = rawPhone.replace(/\D/g, "");
  if (!digits || digits.length < 7) {
    return { normalizedPhone: null, hasWhatsApp: false };
  }

  // Quitar prefijo internacional 00 si existe
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  const cc = defaultCountryCode.replace(/\D/g, "") || "54";

  // Si empieza con 0 local (ej. 011..., 0351...), quitar el 0
  if (digits.startsWith("0") && !digits.startsWith(cc)) {
    digits = digits.slice(1);
  }

  // Caso especial Argentina (+54):
  // Los celulares en WhatsApp llevan 549 + código de área + número (sin el 15)
  if (cc === "54") {
    if (digits.startsWith("549") && digits.length >= 12) {
      return { normalizedPhone: digits, hasWhatsApp: true };
    }
    if (digits.startsWith("54") && !digits.startsWith("549")) {
      const rest = digits.slice(2);
      // Si tiene 10 dígitos (área + número), agregar 9 para WhatsApp móvil
      if (rest.length === 10) {
        return { normalizedPhone: `549${rest}`, hasWhatsApp: true };
      }
      return { normalizedPhone: digits, hasWhatsApp: digits.length >= 11 };
    }
    // Número local argentino (ej: 11 15 4523 8910 -> 12 dígitos o 11 4523 8910 -> 10 dígitos)
    if (digits.length === 10) {
      return { normalizedPhone: `549${digits}`, hasWhatsApp: true };
    }
    if (digits.length === 12 && digits.includes("15")) {
      // Quitar "15" después del código de área de 2-4 dígitos
      const cleaned = digits.replace(/^(\d{2,4})15(\d{6,8})$/, "$1$2");
      if (cleaned.length === 10) {
        return { normalizedPhone: `549${cleaned}`, hasWhatsApp: true };
      }
    }
  }

  // Resto de países: si ya empieza con el código de país y tiene longitud válida
  if (digits.startsWith(cc) && digits.length >= 10 && digits.length <= 15) {
    return { normalizedPhone: digits, hasWhatsApp: true };
  }

  // Si es un número local (8 a 11 dígitos), anteponer código de país
  if (digits.length >= 8 && digits.length <= 11) {
    const full = `${cc}${digits}`;
    return { normalizedPhone: full, hasWhatsApp: full.length >= 10 && full.length <= 15 };
  }

  // Si ya parece un número internacional completo de otro país
  if (digits.length >= 10 && digits.length <= 15) {
    return { normalizedPhone: digits, hasWhatsApp: true };
  }

  return { normalizedPhone: digits, hasWhatsApp: false };
}

export function buildWhatsAppUrl(normalizedPhone: string, message?: string): string {
  const digits = normalizedPhone.replace(/\D/g, "");
  const base = `https://wa.me/${digits}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

/**
 * Formatea en vivo un número de WhatsApp con +, espacios y guion medio
 * (ej: 5491148213301 -> +54 9 11 4821-3301 | 5493516123456 -> +54 9 351 612-3456)
 */
export function formatWhatsAppDisplay(input: string | null | undefined): string {
  if (!input) return "";
  const digits = input.replace(/\D/g, "").slice(0, 15);
  if (!digits) return "";

  // Argentina móvil: +54 9 ...
  if (digits.startsWith("549")) {
    const rest = digits.slice(3);
    if (!rest) return "+54 9";
    // AMBA / Buenos Aires (código de área 11 + 4 + 4)
    if (rest.startsWith("11")) {
      const num = rest.slice(2);
      if (!num) return "+54 9 11";
      if (num.length <= 4) return `+54 9 11 ${num}`;
      return `+54 9 11 ${num.slice(0, 4)}-${num.slice(4, 8)}`;
    }
    // Interior Argentina (código de área de 3 dígitos + 3 + 4, ej: 351, 341)
    if (rest.length <= 3) return `+54 9 ${rest}`;
    const area = rest.slice(0, 3);
    const num = rest.slice(3);
    if (num.length <= 3) return `+54 9 ${area} ${num}`;
    return `+54 9 ${area} ${num.slice(0, 3)}-${num.slice(3, 7)}`;
  }

  // Argentina sin el 9 todavía
  if (digits.startsWith("54")) {
    const rest = digits.slice(2);
    if (!rest) return "+54";
    if (rest.length <= 2) return `+54 ${rest}`;
    const area = rest.slice(0, 2);
    const num = rest.slice(2);
    if (num.length <= 4) return `+54 ${area} ${num}`;
    return `+54 ${area} ${num.slice(0, 4)}-${num.slice(4, 8)}`;
  }

  // USA / Canadá (+1 XXX XXX-XXXX)
  if (digits.startsWith("1")) {
    const rest = digits.slice(1);
    if (!rest) return "+1";
    if (rest.length <= 3) return `+1 ${rest}`;
    if (rest.length <= 6) return `+1 ${rest.slice(0, 3)} ${rest.slice(3)}`;
    return `+1 ${rest.slice(0, 3)} ${rest.slice(3, 6)}-${rest.slice(6, 10)}`;
  }

  // Uruguay (+598 XX XXX-XXX)
  if (digits.startsWith("598")) {
    const rest = digits.slice(3);
    if (!rest) return "+598";
    if (rest.length <= 2) return `+598 ${rest}`;
    if (rest.length <= 5) return `+598 ${rest.slice(0, 2)} ${rest.slice(2)}`;
    return `+598 ${rest.slice(0, 2)} ${rest.slice(2, 5)}-${rest.slice(5, 8)}`;
  }

  // Otros países de 2 dígitos (MX 52, ES 34, CO 57, CL 56, etc.)
  if (digits.length <= 2) return `+${digits}`;
  const cc = digits.slice(0, 2);
  const rest = digits.slice(2);
  if (rest.length <= 2) return `+${cc} ${rest}`;
  if (rest.length <= 6) return `+${cc} ${rest.slice(0, 2)} ${rest.slice(2)}`;
  return `+${cc} ${rest.slice(0, 2)} ${rest.slice(2, 6)}-${rest.slice(6, 10)}`;
}
