import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

/**
 * Elimina únicamente leads ficticios (place_id LIKE 'demo_%') y campañas Demo.
 * Jamás toca leads reales provenientes de Google Places o cargados manualmente.
 */
export async function DELETE() {
  try {
    const supabase = createSupabaseAdminClient();

    const { data: deletedLeads, error: leadsError } = await supabase
      .from("leads")
      .delete()
      .like("place_id", "demo_%")
      .select("id");

    if (leadsError) {
      return NextResponse.json({ error: leadsError.message }, { status: 500 });
    }

    const { data: deletedCampaigns, error: campaignsError } = await supabase
      .from("campaigns")
      .delete()
      .eq("source", "demo")
      .select("id");

    if (campaignsError) {
      return NextResponse.json(
        { error: campaignsError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      deletedLeadsCount: deletedLeads?.length ?? 0,
      deletedCampaignsCount: deletedCampaigns?.length ?? 0,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error limpiando datos de demostración.",
      },
      { status: 500 }
    );
  }
}
