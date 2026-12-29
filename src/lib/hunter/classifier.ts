import type { WebsiteStatus } from "@/types/lead";

const SOCIAL_DOMAINS = [
  "instagram.com",
  "facebook.com",
  "fb.com",
  "tiktok.com",
  "linktr.ee",
  "linktree.com",
  "wa.me",
  "whatsapp.com",
  "api.whatsapp.com",
  "mercadolibre.com",
  "pedidosya.com",
  "rappi.com",
  "twitter.com",
  "x.com",
  "youtube.com",
  "beacons.ai",
  "bio.link",
  "taplink.cc",
  "sites.google.com",
];

/**
 * Clasificación rápida inicial de la URL (sin hacer petición HTTP todavía).
 * En Fase 3 se complementa con la auditoría HTTP/SSL/Mobile completa.
 */
export function quickClassifyWebsite(url: string | null | undefined): {
  status: WebsiteStatus;
  notes: string;
} {
  if (!url || !url.trim()) {
    return {
      status: "NO_WEBSITE",
      notes: "No tiene sitio web registrado en Google Maps.",
    };
  }

  try {
    const normalized = url.startsWith("http") ? url : `https://${url}`;
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

    const matchedSocial = SOCIAL_DOMAINS.find(
      (domain) => host === domain || host.endsWith(`.${domain}`)
    );

    if (matchedSocial) {
      return {
        status: "SOCIAL_ONLY",
        notes: `Solo usa ${matchedSocial} en lugar de un sitio web propio.`,
      };
    }

    if (parsed.protocol === "http:") {
      return {
        status: "BROKEN_OR_OUTDATED",
        notes: "Sitio registrado sin HTTPS (pendiente de auditoría completa).",
      };
    }

    return {
      status: "PENDING",
      notes: "Sitio web detectado — pendiente de auditoría técnica.",
    };
  } catch {
    return {
      status: "BROKEN_OR_OUTDATED",
      notes: "URL mal formada o inválida en Google Maps.",
    };
  }
}

/**
 * Motor de Lead Scoring (0 a 100 puntos)
 * Prioriza negocios sin web (o solo redes) con buenas reseñas y canales de contacto.
 */
export function calculateLeadScore(input: {
  websiteStatus: WebsiteStatus;
  googleRating: number | null;
  googleReviewsCount: number;
  hasWhatsApp: boolean;
  hasEmail: boolean;
}): number {
  let score = 0;

  // 1. Oportunidad Web (hasta 45 pts)
  switch (input.websiteStatus) {
    case "NO_WEBSITE":
      score += 45;
      break;
    case "SOCIAL_ONLY":
      score += 38;
      break;
    case "BROKEN_OR_OUTDATED":
      score += 30;
      break;
    case "PENDING":
      score += 10;
      break;
    case "VALID_WEBSITE":
      score += 5;
      break;
  }

  // 2. Salud comercial del negocio (hasta 30 pts)
  if ((input.googleRating ?? 0) >= 4.0) {
    score += 10;
  }
  if (input.googleReviewsCount >= 50) {
    score += 20;
  } else if (input.googleReviewsCount >= 15) {
    score += 12;
  } else if (input.googleReviewsCount >= 5) {
    score += 5;
  }

  // 3. Canales de contacto disponibles (hasta 25 pts)
  if (input.hasWhatsApp) score += 15;
  if (input.hasEmail) score += 10;

  return Math.min(100, Math.max(0, score));
}
