import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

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
      .limit(200);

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

    if (crmStatus && crmStatus !== "ALL") {
      query = query.eq("crm_status", crmStatus);
    }

    if (hasWhatsApp === "true") {
      query = query.eq("has_whatsapp", true);
    }

    if (hasEmail === "true") {
      query = query.not("email", "is", null);
    }

    if (minScore) {
      const scoreNum = Number(minScore);
      if (!Number.isNaN(scoreNum)) {
        query = query.gte("lead_score", scoreNum);
      }
    }

    if (campaignId && campaignId !== "ALL") {
      query = query.eq("campaign_id", campaignId);
    }

    if (search) {
      query = query.or(
        `business_name.ilike.%${search}%,city.ilike.%${search}%,niche.ilike.%${search}%`
      );
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ leads: data ?? [] });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Error cargando leads.",
      },
      { status: 500 }
    );
  }
}
