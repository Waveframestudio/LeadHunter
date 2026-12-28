import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET() {
  const hasSupabaseUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const hasSupabaseKey = Boolean(
    process.env.SUPABASE_SECRET_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
  const hasGooglePlacesKey = Boolean(process.env.GOOGLE_PLACES_API_KEY);

  if (!hasSupabaseUrl || !hasSupabaseKey) {
    return NextResponse.json({
      ok: true,
      supabase: { connected: false, reason: "Faltan variables de entorno en .env.local" },
      googlePlaces: { configured: hasGooglePlacesKey },
    });
  }

  try {
    const supabase = createSupabaseAdminClient();
    const { count, error } = await supabase
      .from("leads")
      .select("id", { count: "exact", head: true });

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          supabase: { connected: false, reason: error.message },
          googlePlaces: { configured: hasGooglePlacesKey },
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      supabase: { connected: true, leadsCount: count ?? 0 },
      googlePlaces: { configured: hasGooglePlacesKey },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        supabase: {
          connected: false,
          reason: err instanceof Error ? err.message : "Error desconocido",
        },
        googlePlaces: { configured: hasGooglePlacesKey },
      },
      { status: 500 }
    );
  }
}
