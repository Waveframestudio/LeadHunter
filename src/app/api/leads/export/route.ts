import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { Lead } from "@/types/lead";

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value).replace(/\r?\n/g, " ");
  if (str.includes(",") || str.includes('"') || str.includes(";")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const websiteStatus = searchParams.get("websiteStatus");
    const crmStatus = searchParams.get("crmStatus");
    const hasWhatsApp = searchParams.get("hasWhatsApp");
    const hasEmail = searchParams.get("hasEmail");
    const minScore = searchParams.get("minScore");
    const campaignId = searchParams.get("campaignId");
    const search = searchParams.get("search")?.trim();

    const supabase = createSupabaseAdminClient();
    let query = supabase
      .from("leads")
      .select("*")
      .order("lead_score", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1000);

    if (websiteStatus && websiteStatus !== "ALL") {
      if (websiteStatus === "OPPORTUNITY") {
        query = query.in("website_status", [
          "NO_WEBSITE",
          "SOCIAL_ONLY",
          "BROKEN_OR_OUTDATED",
        ]);
      } else {
        query = query.eq("website_status", websiteStatus);
      }
    }
    if (crmStatus && crmStatus !== "ALL") query = query.eq("crm_status", crmStatus);
    if (hasWhatsApp === "true") query = query.eq("has_whatsapp", true);
    if (hasEmail === "true") query = query.not("email", "is", null);
    if (minScore && !Number.isNaN(Number(minScore))) {
      query = query.gte("lead_score", Number(minScore));
    }
    if (campaignId && campaignId !== "ALL") query = query.eq("campaign_id", campaignId);
    if (search) {
      query = query.or(
        `business_name.ilike.%${search}%,city.ilike.%${search}%,niche.ilike.%${search}%`
      );
    }

    const { data, error } = await query;
    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    const leads = (data ?? []) as Lead[];
    const headers = [
      "Score",
      "Negocio",
      "Rubro",
      "Ciudad",
      "Direccion",
      "Estado Web",
      "URL Web",
      "Diagnostico",
      "WhatsApp",
      "Link WhatsApp",
      "Email",
      "Rating Google",
      "Resenas",
      "Etapa CRM",
      "Notas",
    ];

    const rows = leads.map((l) => [
      l.lead_score,
      l.business_name,
      l.niche,
      l.city,
      l.address,
      l.website_status,
      l.website_url,
      l.audit_notes,
      l.normalized_phone ? `+${l.normalized_phone}` : "",
      l.normalized_phone ? `https://wa.me/${l.normalized_phone}` : "",
      l.email,
      l.google_rating,
      l.google_reviews_count,
      l.crm_status,
      l.notes,
    ]);

    // BOM UTF-8 (\uFEFF) para que Excel en español abra acentos y ñ correctamente
    const csvLines = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((row) => row.map(escapeCsvCell).join(",")),
    ];
    const csvContent = "\uFEFF" + csvLines.join("\r\n");

    const dateTag = new Date().toISOString().slice(0, 10);
    return new Response(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="leadhunter-leads-${dateTag}.csv"`,
      },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Error exportando CSV.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
