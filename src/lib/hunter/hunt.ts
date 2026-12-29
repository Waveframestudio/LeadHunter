import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { normalizePhoneForWhatsApp } from "./phone";
import { calculateLeadScore, quickClassifyWebsite } from "./classifier";
import { searchGooglePlaces } from "./providers/google-places";
import { searchDemoBusinesses } from "./providers/demo-provider";
import type { Campaign, Lead } from "@/types/lead";

export interface HuntInput {
  niche: string;
  city: string;
  countryCode: string;
  radiusMeters: number;
  maxResults: number;
  mode: "auto" | "google_places" | "demo";
}

export interface HuntResult {
  campaign: Campaign;
  savedLeads: Lead[];
  stats: {
    sourceUsed: "google_places" | "demo";
    totalFound: number;
    totalSaved: number;
    duplicatesSkipped: number;
  };
}

export async function runLeadHunt(input: HuntInput): Promise<HuntResult> {
  const supabase = createSupabaseAdminClient();
  const googleApiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();

  let sourceUsed: "google_places" | "demo" = "demo";
  if (input.mode === "google_places") {
    if (!googleApiKey) {
      throw new Error(
        "No configuraste GOOGLE_PLACES_API_KEY en .env.local. Usa el Modo Demo o agrega tu clave."
      );
    }
    sourceUsed = "google_places";
  } else if (input.mode === "auto" && googleApiKey) {
    sourceUsed = "google_places";
  }

  // 1. Obtener resultados de la fuente
  const rawResults =
    sourceUsed === "google_places"
      ? await searchGooglePlaces(input, googleApiKey!)
      : await searchDemoBusinesses(input);

  // 2. Crear registro de campaña
  const campaignName = `${input.niche} — ${input.city}`;
  const { data: campaign, error: campaignError } = await supabase
    .from("campaigns")
    .insert({
      name: campaignName,
      niche: input.niche,
      city: input.city,
      country_code: input.countryCode,
      radius_meters: input.radiusMeters,
      source: sourceUsed,
      total_found: rawResults.length,
      total_saved: 0,
    })
    .select("*")
    .single();

  if (campaignError || !campaign) {
    throw new Error(
      `No se pudo crear la campaña en Supabase: ${campaignError?.message}`
    );
  }

  if (rawResults.length === 0) {
    return {
      campaign: campaign as Campaign,
      savedLeads: [],
      stats: {
        sourceUsed,
        totalFound: 0,
        totalSaved: 0,
        duplicatesSkipped: 0,
      },
    };
  }

  // 3. Deduplicación contra leads ya existentes (por place_id y normalized_phone)
  const placeIds = rawResults.map((r) => r.placeId).filter(Boolean);
  const normalizedCandidates = rawResults.map((r) => ({
    raw: r,
    phone: normalizePhoneForWhatsApp(r.phoneRaw, input.countryCode),
  }));

  const normalizedPhones = normalizedCandidates
    .map((c) => c.phone.normalizedPhone)
    .filter((p): p is string => Boolean(p));

  const existingPlaceIds = new Set<string>();
  const existingPhones = new Set<string>();

  if (placeIds.length > 0) {
    const { data: byPlace } = await supabase
      .from("leads")
      .select("place_id")
      .in("place_id", placeIds);
    for (const row of byPlace ?? []) {
      if (row.place_id) existingPlaceIds.add(row.place_id);
    }
  }

  if (normalizedPhones.length > 0) {
    const { data: byPhone } = await supabase
      .from("leads")
      .select("normalized_phone")
      .in("normalized_phone", normalizedPhones);
    for (const row of byPhone ?? []) {
      if (row.normalized_phone) existingPhones.add(row.normalized_phone);
    }
  }

  // También deduplicar dentro del mismo lote
  const seenBatchPhones = new Set<string>();
  const toInsert = [];
  let duplicatesSkipped = 0;

  for (const { raw, phone } of normalizedCandidates) {
    const isDuplicatePlace = existingPlaceIds.has(raw.placeId);
    const isDuplicatePhone =
      Boolean(phone.normalizedPhone) &&
      (existingPhones.has(phone.normalizedPhone!) ||
        seenBatchPhones.has(phone.normalizedPhone!));

    if (isDuplicatePlace || isDuplicatePhone) {
      duplicatesSkipped++;
      continue;
    }

    if (phone.normalizedPhone) {
      seenBatchPhones.add(phone.normalizedPhone);
    }

    const { status, notes } = quickClassifyWebsite(raw.websiteUrl);
    const score = calculateLeadScore({
      websiteStatus: status,
      googleRating: raw.googleRating,
      googleReviewsCount: raw.googleReviewsCount,
      hasWhatsApp: phone.hasWhatsApp,
      hasEmail: false,
    });

    toInsert.push({
      campaign_id: campaign.id,
      place_id: raw.placeId,
      business_name: raw.businessName,
      niche: raw.niche,
      address: raw.address,
      city: raw.city,
      phone_raw: raw.phoneRaw,
      normalized_phone: phone.normalizedPhone,
      has_whatsapp: phone.hasWhatsApp,
      website_url: raw.websiteUrl,
      website_status: status,
      audit_notes: notes,
      google_rating: raw.googleRating,
      google_reviews_count: raw.googleReviewsCount,
      google_maps_url: raw.googleMapsUrl,
      lead_score: score,
      crm_status: status === "NO_WEBSITE" || status === "SOCIAL_ONLY" ? "QUALIFIED" : "NEW",
    });
  }

  let savedLeads: Lead[] = [];
  if (toInsert.length > 0) {
    const { data: inserted, error: insertError } = await supabase
      .from("leads")
      .insert(toInsert)
      .select("*");

    if (insertError) {
      throw new Error(`Error guardando leads en Supabase: ${insertError.message}`);
    }
    savedLeads = (inserted ?? []) as Lead[];
  }

  // 4. Actualizar métricas de la campaña
  const { data: updatedCampaign } = await supabase
    .from("campaigns")
    .update({ total_saved: savedLeads.length })
    .eq("id", campaign.id)
    .select("*")
    .single();

  return {
    campaign: (updatedCampaign ?? campaign) as Campaign,
    savedLeads,
    stats: {
      sourceUsed,
      totalFound: rawResults.length,
      totalSaved: savedLeads.length,
      duplicatesSkipped,
    },
  };
}
