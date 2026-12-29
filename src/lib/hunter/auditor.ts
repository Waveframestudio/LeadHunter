import * as cheerio from "cheerio";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { calculateLeadScore, quickClassifyWebsite } from "./classifier";
import type { Lead, WebsiteStatus } from "@/types/lead";

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

const BLOCKED_EMAIL_DOMAINS = [
  "example.com",
  "domain.com",
  "email.com",
  "sentry.io",
  "wixpress.com",
  "wix.com",
  "wordpress.com",
  "wordpress.org",
  "schema.org",
  "w3.org",
  "cloudflare.com",
  "googleapis.com",
  "googleusercontent.com",
  "facebook.com",
  "instagram.com",
  "twitter.com",
];

const BLOCKED_EMAIL_EXTENSIONS = [
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".svg",
  ".webp",
  ".ico",
  ".css",
  ".js",
  ".woff",
  ".woff2",
  ".pdf",
];

const BLOCKED_EMAIL_PREFIXES = [
  "noreply@",
  "no-reply@",
  "donotreply@",
  "do-not-reply@",
  "mailer-daemon@",
  "postmaster@",
  "webmaster@",
];

const PUBLIC_BIO_DOMAINS = ["linktr.ee", "beacons.ai", "bio.link", "taplink.cc"];

function isPrivateOrUnsafeHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }
  // Rangos IPv4 privados
  if (/^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(host)) {
    return true;
  }
  return false;
}

function isValidBusinessEmail(rawEmail: string): boolean {
  const email = rawEmail.trim().toLowerCase();
  if (email.length < 6 || email.length > 120) return false;
  if (BLOCKED_EMAIL_PREFIXES.some((p) => email.startsWith(p))) return false;
  if (BLOCKED_EMAIL_EXTENSIONS.some((ext) => email.endsWith(ext))) return false;

  const parts = email.split("@");
  if (parts.length !== 2) return false;
  const domain = parts[1];
  if (!domain.includes(".")) return false;
  if (
    BLOCKED_EMAIL_DOMAINS.some(
      (blocked) => domain === blocked || domain.endsWith(`.${blocked}`)
    )
  ) {
    return false;
  }

  return true;
}

function pickBestEmail(emails: string[]): string | null {
  const unique = Array.from(
    new Set(emails.map((e) => e.trim().toLowerCase()).filter(isValidBusinessEmail))
  );
  if (unique.length === 0) return null;

  // Priorizar emails de contacto directo
  const preferred = unique.find((e) =>
    /^(contacto|info|hola|ventas|administracion|turnos|consultas)@/.test(e)
  );
  return preferred ?? unique[0];
}

function extractEmailsFromHtml(html: string): {
  email: string | null;
  source: "mailto" | "web_scrape" | null;
  contactPageHref: string | null;
} {
  const $ = cheerio.load(html);

  // 1. Buscar en enlaces mailto: (mayor confianza)
  const mailtoEmails: string[] = [];
  $('a[href^="mailto:"]').each((_, el) => {
    const href = $(el).attr("href") || "";
    const cleaned = href.replace(/^mailto:/i, "").split("?")[0].trim();
    if (cleaned) mailtoEmails.push(cleaned);
  });

  const bestMailto = pickBestEmail(mailtoEmails);
  if (bestMailto) {
    return { email: bestMailto, source: "mailto", contactPageHref: null };
  }

  // 2. Buscar en el texto visible y atributos del HTML
  const textMatches = $.text().match(EMAIL_REGEX) ?? [];
  const rawMatches = html.match(EMAIL_REGEX) ?? [];
  const bestText = pickBestEmail([...textMatches, ...rawMatches]);
  if (bestText) {
    return { email: bestText, source: "web_scrape", contactPageHref: null };
  }

  // 3. Buscar enlace a página de contacto para segundo intento
  let contactPageHref: string | null = null;
  $("a[href]").each((_, el) => {
    if (contactPageHref) return;
    const href = ($(el).attr("href") || "").trim();
    const text = $(el).text().toLowerCase();
    if (
      /contact|contacto|nosotros|about/i.test(href) ||
      /contact|contacto/i.test(text)
    ) {
      if (!href.startsWith("#") && !href.startsWith("javascript:") && !href.startsWith("tel:")) {
        contactPageHref = href;
      }
    }
  });

  return { email: null, source: null, contactPageHref };
}

async function safeFetchHtml(url: string): Promise<{
  ok: boolean;
  status: number;
  finalUrl: string;
  html: string;
} | null> {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (isPrivateOrUnsafeHost(parsed.hostname)) return null;

    const response = await fetch(parsed.toString(), {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(7000),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; LeadHunterAuditor/1.0; +https://leadhunter.local)",
        Accept: "text/html,application/xhtml+xml",
      },
    });

    const contentType = response.headers.get("content-type") || "";
    const html = contentType.includes("text/html")
      ? (await response.text()).slice(0, 350_000)
      : "";

    return {
      ok: response.ok,
      status: response.status,
      finalUrl: response.url || parsed.toString(),
      html,
    };
  } catch {
    return null;
  }
}

function buildDemoEmail(lead: Lead): string | null {
  if (!lead.place_id?.startsWith("demo_")) return null;
  // Simular hallazgo de email en ~70% de los leads demo para probar todo el flujo
  const hash = lead.business_name
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  if (hash % 10 < 3) return null;

  const slug = lead.business_name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 22);

  return hash % 2 === 0 ? `contacto.${slug}@gmail.com` : `info@${slug}.com.ar`;
}

export interface AuditResult {
  lead: Lead;
  emailFound: boolean;
}

export async function auditAndEnrichLead(leadId: string): Promise<AuditResult> {
  const supabase = createSupabaseAdminClient();
  const { data: leadRow, error } = await supabase
    .from("leads")
    .select("*")
    .eq("id", leadId)
    .single();

  if (error || !leadRow) {
    throw new Error("Lead no encontrado.");
  }

  const lead = leadRow as Lead;
  let websiteStatus: WebsiteStatus = lead.website_status;
  let auditNotes = lead.audit_notes ?? "";
  let hasSsl: boolean | null = lead.has_ssl;
  let isMobileFriendly: boolean | null = lead.is_mobile_friendly;
  let httpStatus: number | null = lead.http_status;
  let email: string | null = lead.email;
  let emailSource: string | null = lead.email_source;

  const quick = quickClassifyWebsite(lead.website_url);

  if (quick.status === "NO_WEBSITE") {
    websiteStatus = "NO_WEBSITE";
    hasSsl = false;
    isMobileFriendly = false;
    httpStatus = null;
    auditNotes = "Confirmado: el negocio no tiene sitio web propio.";
  } else if (quick.status === "SOCIAL_ONLY") {
    websiteStatus = "SOCIAL_ONLY";
    auditNotes = quick.notes;
    // Si es un link bio público (Linktree, etc.), intentar extraer email si no tiene
    if (lead.website_url && !email) {
      try {
        const host = new URL(lead.website_url).hostname.replace(/^www\./, "");
        if (PUBLIC_BIO_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`))) {
          const res = await safeFetchHtml(lead.website_url);
          if (res?.html) {
            const extracted = extractEmailsFromHtml(res.html);
            if (extracted.email) {
              email = extracted.email;
              emailSource = `bio_${extracted.source}`;
            }
          }
        }
      } catch {
        // Ignorar errores de bio links
      }
    }
  } else if (lead.website_url) {
    const normalizedUrl = lead.website_url.startsWith("http")
      ? lead.website_url
      : `https://${lead.website_url}`;

    const page = await safeFetchHtml(normalizedUrl);
    if (!page) {
      websiteStatus = "BROKEN_OR_OUTDATED";
      hasSsl = normalizedUrl.startsWith("https://");
      isMobileFriendly = false;
      httpStatus = 0;
      auditNotes = "El sitio web no responde o el dominio está caído/expirado.";
    } else {
      httpStatus = page.status;
      hasSsl = page.finalUrl.startsWith("https://");

      if (!page.ok || page.status >= 400) {
        websiteStatus = "BROKEN_OR_OUTDATED";
        isMobileFriendly = false;
        auditNotes = `El sitio devolvió error HTTP ${page.status}.`;
      } else {
        const $ = cheerio.load(page.html);
        isMobileFriendly = $('meta[name="viewport"]').length > 0;

        // Extraer email de la home
        if (!email) {
          const homeExtract = extractEmailsFromHtml(page.html);
          if (homeExtract.email) {
            email = homeExtract.email;
            emailSource = homeExtract.source;
          } else if (homeExtract.contactPageHref) {
            try {
              const contactUrl = new URL(
                homeExtract.contactPageHref,
                page.finalUrl
              ).toString();
              if (new URL(contactUrl).origin === new URL(page.finalUrl).origin) {
                const contactPage = await safeFetchHtml(contactUrl);
                if (contactPage?.ok && contactPage.html) {
                  const contactExtract = extractEmailsFromHtml(contactPage.html);
                  if (contactExtract.email) {
                    email = contactExtract.email;
                    emailSource = "contact_page";
                  }
                }
              }
            } catch {
              // Ignorar si la URL de contacto es inválida
            }
          }
        }

        const issues: string[] = [];
        if (!hasSsl) issues.push("Sin certificado SSL (HTTP inseguro)");
        if (!isMobileFriendly) issues.push("Sin meta viewport (no adaptado a móviles)");

        if (issues.length > 0) {
          websiteStatus = "BROKEN_OR_OUTDATED";
          auditNotes = `Oportunidad de rediseño: ${issues.join(" • ")}.`;
        } else {
          websiteStatus = "VALID_WEBSITE";
          auditNotes = "Sitio activo con HTTPS y diseño responsive básico.";
        }
      }
    }
  }

  // Enriquecimiento demo si aplica y no se encontró email real
  if (!email && lead.place_id?.startsWith("demo_")) {
    const demoEmail = buildDemoEmail(lead);
    if (demoEmail) {
      email = demoEmail;
      emailSource = "demo_enrichment";
    }
  }

  const newScore = calculateLeadScore({
    websiteStatus,
    googleRating: lead.google_rating,
    googleReviewsCount: lead.google_reviews_count,
    hasWhatsApp: lead.has_whatsapp,
    hasEmail: Boolean(email),
  });

  const nextCrmStatus =
    lead.crm_status === "NEW" &&
    (websiteStatus === "NO_WEBSITE" ||
      websiteStatus === "SOCIAL_ONLY" ||
      websiteStatus === "BROKEN_OR_OUTDATED")
      ? "QUALIFIED"
      : lead.crm_status;

  const { data: updated, error: updateError } = await supabase
    .from("leads")
    .update({
      website_status: websiteStatus,
      audit_notes: auditNotes,
      has_ssl: hasSsl,
      is_mobile_friendly: isMobileFriendly,
      http_status: httpStatus,
      email,
      email_source: emailSource,
      lead_score: newScore,
      crm_status: nextCrmStatus,
    })
    .eq("id", lead.id)
    .select("*")
    .single();

  if (updateError || !updated) {
    throw new Error(
      `No se pudo guardar el resultado de auditoría: ${updateError?.message}`
    );
  }

  return {
    lead: updated as Lead,
    emailFound: Boolean(email && !lead.email),
  };
}
