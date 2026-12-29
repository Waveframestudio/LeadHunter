import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const createTemplateSchema = z.object({
  name: z.string().trim().min(2, "Nombre requerido").max(120),
  channel: z.enum(["WHATSAPP", "EMAIL"]),
  subject: z.string().trim().max(200).nullable().optional(),
  body: z.string().trim().min(5, "El mensaje es demasiado corto").max(4000),
  is_default: z.boolean().optional().default(false),
});

export async function GET() {
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from("templates")
      .select("*")
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ templates: data ?? [] });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Error cargando plantillas.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createTemplateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Datos de plantilla inválidos.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from("templates")
      .insert({
        name: parsed.data.name,
        channel: parsed.data.channel,
        subject:
          parsed.data.channel === "EMAIL" ? parsed.data.subject || null : null,
        body: parsed.data.body,
        is_default: parsed.data.is_default,
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "No se pudo crear la plantilla." },
        { status: 500 }
      );
    }

    return NextResponse.json({ template: data }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Error creando plantilla.",
      },
      { status: 500 }
    );
  }
}
