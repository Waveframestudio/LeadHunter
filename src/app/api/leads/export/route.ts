import ExcelJS from "exceljs";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { CRM_STAGE_MAP, WEBSITE_STATUS_META } from "@/lib/crm/constants";
import type { Lead } from "@/types/lead";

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

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "LeadHunter — WaveFrame Studio";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet("Prospectos", {
      views: [{ state: "frozen", ySplit: 1 }],
    });

    sheet.columns = [
      { header: "Score", key: "score", width: 9 },
      { header: "Negocio", key: "business", width: 28 },
      { header: "Rubro", key: "niche", width: 18 },
      { header: "Ciudad", key: "city", width: 18 },
      { header: "Dirección", key: "address", width: 32 },
      { header: "Presencia Web", key: "webStatus", width: 16 },
      { header: "WhatsApp", key: "whatsapp", width: 20 },
      { header: "Email", key: "email", width: 30 },
      { header: "Sitio Web", key: "website", width: 32 },
      { header: "Diagnóstico", key: "audit", width: 42 },
      { header: "Rating", key: "rating", width: 10 },
      { header: "Reseñas", key: "reviews", width: 11 },
      { header: "Etapa CRM", key: "stage", width: 15 },
      { header: "Notas", key: "notes", width: 32 },
    ];

    // Estilizar encabezado en Espresso Bark (#2A1E17) + Desert Linen (#EFE4D2)
    const headerRow = sheet.getRow(1);
    headerRow.height = 28;
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF2A1E17" },
      };
      cell.font = {
        name: "Calibri",
        size: 11,
        bold: true,
        color: { argb: "FFEFE4D2" },
      };
      cell.alignment = { vertical: "middle", horizontal: "left" };
      cell.border = {
        bottom: { style: "medium", color: { argb: "FFFF5A4E" } },
      };
    });
    headerRow.getCell(1).alignment = { vertical: "middle", horizontal: "center" };
    headerRow.getCell(11).alignment = { vertical: "middle", horizontal: "center" };
    headerRow.getCell(12).alignment = { vertical: "middle", horizontal: "center" };

    // Cargar filas con formato limpio y links clickeables
    leads.forEach((lead, index) => {
      const webLabel =
        WEBSITE_STATUS_META[lead.website_status]?.label ?? lead.website_status;
      const stageLabel =
        CRM_STAGE_MAP[lead.crm_status]?.label ?? lead.crm_status;

      const row = sheet.addRow({
        score: lead.lead_score,
        business: lead.business_name,
        niche: lead.niche ?? "",
        city: lead.city ?? "",
        address: lead.address ?? "",
        webStatus: webLabel,
        whatsapp: lead.normalized_phone ? `+${lead.normalized_phone}` : "",
        email: lead.email ?? "",
        website: lead.website_url ?? "",
        audit: lead.audit_notes ?? "",
        rating: lead.google_rating ?? "",
        reviews: lead.google_reviews_count,
        stage: stageLabel,
        notes: lead.notes ?? "",
      });

      row.height = 22;
      const isEven = index % 2 === 1;
      const rowBg = isEven ? "FFF7F0E4" : "FFFFFFFF";

      row.eachCell((cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: rowBg },
        };
        cell.font = {
          name: "Calibri",
          size: 10.5,
          color: { argb: "FF2A1E17" },
        };
        cell.alignment = { vertical: "middle", horizontal: "left" };
        cell.border = {
          bottom: { style: "thin", color: { argb: "FFD6C3A8" } },
        };
      });

      // Score destacado en Coral Flame si es >= 75
      const scoreCell = row.getCell("score");
      scoreCell.alignment = { vertical: "middle", horizontal: "center" };
      scoreCell.font = {
        name: "Calibri",
        size: 10.5,
        bold: true,
        color: { argb: lead.lead_score >= 75 ? "FFFFFFFF" : "FF2A1E17" },
      };
      if (lead.lead_score >= 75) {
        scoreCell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFF5A4E" },
        };
      }

      // Negocio en negrita
      row.getCell("business").font = {
        name: "Calibri",
        size: 10.5,
        bold: true,
        color: { argb: "FF2A1E17" },
      };

      // Hipervínculo directo a WhatsApp
      if (lead.normalized_phone) {
        const waCell = row.getCell("whatsapp");
        waCell.value = {
          text: `+${lead.normalized_phone}`,
          hyperlink: `https://wa.me/${lead.normalized_phone}`,
        };
        waCell.font = {
          name: "Calibri",
          size: 10.5,
          underline: true,
          color: { argb: "FF047857" },
        };
      }

      // Hipervínculo al sitio web si existe
      if (lead.website_url) {
        const webCell = row.getCell("website");
        webCell.value = {
          text: lead.website_url,
          hyperlink: lead.website_url.startsWith("http")
            ? lead.website_url
            : `https://${lead.website_url}`,
        };
        webCell.font = {
          name: "Calibri",
          size: 10.5,
          underline: true,
          color: { argb: "FF2A1E17" },
        };
      }

      row.getCell("rating").alignment = { vertical: "middle", horizontal: "center" };
      row.getCell("reviews").alignment = { vertical: "middle", horizontal: "center" };
    });

    // Activar AutoFilter en todas las columnas
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: Math.max(leads.length + 1, 1), column: 14 },
    };

    const buffer = await workbook.xlsx.writeBuffer();
    const dateTag = new Date().toISOString().slice(0, 10);

    return new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="LeadHunter-Prospectos-${dateTag}.xlsx"`,
      },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error:
          error instanceof Error ? error.message : "Error exportando Excel.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
