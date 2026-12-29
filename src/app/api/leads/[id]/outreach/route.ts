import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { Lead } from "@/types/lead";

const outreachSchema = z.object({
  channel: z.enum(["WHATSAPP", "EMAIL", "CALL", "NOTE"]),
  templateId: z.string().uuid().nullable().optional(),
  messageSent: z.string().trim().min(1).max(5000),
  markAsContacted: z.boolean().optional().default(true),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = outreachSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos de contacto inválidos." },
        { status: 400 }
      );
    }

    const supabase = createSupabaseAdminClient();
    const { data: leadRow, error: leadFetchError } = await supabase
      .from("leads")
      .select("*")
      .eq("id", id)
      .single();

    if (leadFetchError || !leadRow) {
      return NextResponse.json({ error: "Lead no encontrado." }, { status: 404 });
    }

    const lead = leadRow as Lead;

    // 1. Registrar en outreach_logs
    const { data: log, error: logError } = await supabase
      .from("outreach_logs")
      .insert({
        lead_id: id,
        template_id: parsed.data.templateId ?? null,
        channel: parsed.data.channel,
        message_sent: parsed.data.messageSent,
      })
      .select("*")
      .single();

    if (logError || !log) {
      return NextResponse.json(
        { error: logError?.message || "No se pudo registrar el contacto." },
        { status: 500 }
      );
    }

    // 2. Actualizar last_contacted_at y avanzar etapa CRM si corresponde
    const shouldAdvanceStage =
      parsed.data.markAsContacted &&
      (lead.crm_status === "NEW" || lead.crm_status === "QUALIFIED");

    const { data: updatedLead, error: updateError } = await supabase
      .from("leads")
      .update({
        last_contacted_at: new Date().toISOString(),
        ...(shouldAdvanceStage ? { crm_status: "CONTACTED" } : {}),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (updateError || !updatedLead) {
      return NextResponse.json(
        { error: updateError?.message || "Error actualizando el lead." },
        { status: 500 }
      );
    }

    return NextResponse.json({ lead: updatedLead, log }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Error registrando outreach.",
      },
      { status: 500 }
    );
  }
}
