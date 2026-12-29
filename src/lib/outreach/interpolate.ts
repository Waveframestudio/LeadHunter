import type { Lead } from "@/types/lead";

export function getDiagnosticPhrase(lead: Lead): string {
  switch (lead.website_status) {
    case "NO_WEBSITE":
      return "todavía no cuentan con una página web propia";
    case "SOCIAL_ONLY":
      return "derivan únicamente a redes sociales en lugar de tener un sitio web propio";
    case "BROKEN_OR_OUTDATED":
      return "su sitio web actual presenta problemas técnicos o falta de optimización móvil/SSL";
    default:
      return "tienen oportunidad de mejorar su presencia web para captar más consultas";
  }
}

export function interpolateTemplate(text: string, lead: Lead): string {
  const vars: Record<string, string> = {
    nombre: lead.business_name,
    rubro: lead.niche || "su rubro",
    ciudad: lead.city || "su zona",
    diagnostico: getDiagnosticPhrase(lead),
    web: lead.website_url || "sin sitio web",
  };

  return text.replace(/\{\{\s*(nombre|rubro|ciudad|diagnostico|web)\s*\}\}/gi, (_, key: string) => {
    return vars[key.toLowerCase()] ?? "";
  });
}

export function buildMailtoUrl(email: string, subject: string, body: string): string {
  const params = new URLSearchParams();
  if (subject) params.set("subject", subject);
  if (body) params.set("body", body);
  // URLSearchParams usa '+' para espacios; algunos clientes de email prefieren %20
  return `mailto:${email}?${params.toString().replace(/\+/g, "%20")}`;
}
