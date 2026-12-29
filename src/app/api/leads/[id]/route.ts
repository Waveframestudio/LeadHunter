import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { normalizePhoneForWhatsApp } from "@/lib/hunter/phone";
import { calculateLeadScore } from "@/lib/hunter/classifier";
import type { Lead } from "@/types/lead";

const updateLeadSchema = z.object({
  crm_status: z
    .enum([
      "NEW",
      "QUALIFIED",
      "CONTACTED",
      "REPLIED",
      "PROPOSAL",
      "WON",
      "DISCARDED",
    ])
    .optional(),
  email: z.string().trim().email("Email inválido").nullable().or(z.literal("")).optional(),
  phone_raw: z.string().trim().max(40).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = createSupabaseAdminClient();

    const [{ data: lead, error: leadError }, { data: logs, error: logsError }] =
      await Promise.all([
        supabase.from("leads").select("*").eq("id", id).single(),
        supabase
          .from("outreach_logs")
          .select("*")
          .eq("lead_id", id)
          .order("created_at", { ascending: false })
          .limit(30),
      ]);

    if (leadError || !lead) {
      return NextResponse.json({ error: "Lead no encontrado." }, { status: 404 });
    }
    if (logsError) {
      return NextResponse.json({ error: logsError.message }, { status: 500 });
    }

    return NextResponse.json({ lead, logs: logs ?? [] });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Error cargando detalle del lead.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateLeadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Datos inválidos al actualizar el lead.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const supabase = createSupabaseAdminClient();
    const { data: existingRow, error: fetchError } = await supabase
      .from("leads")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchError || !existingRow) {
      return NextResponse.json({ error: "Lead no encontrado." }, { status: 404 });
    }

    const existing = existingRow as Lead;
    const updates: Record<string, unknown> = {};

    if (parsed.data.crm_status !== undefined) {
      updates.crm_status = parsed.data.crm_status;
      if (parsed.data.crm_status === "CONTACTED" && !existing.last_contacted_at) {
        updates.last_contacted_at = new Date().toISOString();
      }
    }

    if (parsed.data.notes !== undefined) {
      updates.notes = parsed.data.notes || null;
    }

    let nextEmail = existing.email;
    if (parsed.data.email !== undefined) {
      nextEmail = parsed.data.email ? parsed.data.email.toLowerCase() : null;
      updates.email = nextEmail;
      if (nextEmail && nextEmail !== existing.email) {
        updates.email_source = "manual";
      }
    }

    let nextHasWhatsApp = existing.has_whatsapp;
    if (parsed.data.phone_raw !== undefined) {
      const defaultCC = process.env.DEFAULT_COUNTRY_CODE?.trim() || "54";
      const normalized = normalizePhoneForWhatsApp(parsed.data.phone_raw, defaultCC);
      updates.phone_raw = parsed.data.phone_raw || null;
      updates.normalized_phone = normalized.normalizedPhone;
      updates.has_whatsapp = normalized.hasWhatsApp;
      nextHasWhatsApp = normalized.hasWhatsApp;
    }

    // Recalcular score si cambió email o teléfono
    if (parsed.data.email !== undefined || parsed.data.phone_raw !== undefined) {
      updates.lead_score = calculateLeadScore({
        websiteStatus: existing.website_status,
        googleRating: existing.google_rating,
        googleReviewsCount: existing.google_reviews_count,
        hasWhatsApp: nextHasWhatsApp,
        hasEmail: Boolean(nextEmail),
      });
    }

    const { data: updated, error: updateError } = await supabase
      .from("leads")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (updateError || !updated) {
      return NextResponse.json(
        { error: updateError?.message || "No se pudo actualizar el lead." },
        { status: 500 }
      );
    }

    return NextResponse.json({ lead: updated });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Error actualizando lead.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = createSupabaseAdminClient();
    const { error } = await supabase.from("leads").delete().eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Error eliminando lead.",
      },
      { status: 500 }
    );
  }
}
