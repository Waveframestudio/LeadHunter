import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { auditAndEnrichLead } from "@/lib/hunter/auditor";
import type { Lead } from "@/types/lead";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const limit = Math.min(Math.max(Number(body.limit ?? 10), 1), 15);

    const supabase = createSupabaseAdminClient();

    // Seleccionar leads pendientes de auditar o sin email verificado aún
    const { data: candidates, error } = await supabase
      .from("leads")
      .select("id")
      .or("website_status.eq.PENDING,email.is.null")
      .order("lead_score", { ascending: false })
      .limit(limit);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const ids = (candidates ?? []).map((c) => c.id as string);
    if (ids.length === 0) {
      return NextResponse.json({
        auditedCount: 0,
        emailsFound: 0,
        updatedLeads: [],
      });
    }

    // Procesar en lotes de 3 para mantener concurrencia controlada
    const updatedLeads: Lead[] = [];
    let emailsFound = 0;

    for (let i = 0; i < ids.length; i += 3) {
      const slice = ids.slice(i, i + 3);
      const settled = await Promise.allSettled(
        slice.map((id) => auditAndEnrichLead(id))
      );

      for (const item of settled) {
        if (item.status === "fulfilled") {
          updatedLeads.push(item.value.lead);
          if (item.value.emailFound) emailsFound++;
        }
      }
    }

    return NextResponse.json({
      auditedCount: updatedLeads.length,
      emailsFound,
      updatedLeads,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error ejecutando auditoría masiva.",
      },
      { status: 500 }
    );
  }
}
