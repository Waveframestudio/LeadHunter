import { NextResponse } from "next/server";
import { z } from "zod";
import { runLeadHunt } from "@/lib/hunter/hunt";

const huntSchema = z.object({
  niche: z.string().trim().min(2, "Ingresá un rubro (mínimo 2 caracteres)").max(100),
  city: z.string().trim().min(2, "Ingresá una ciudad (mínimo 2 caracteres)").max(100),
  countryCode: z.string().trim().regex(/^\d{1,4}$/, "Código de país inválido").default("54"),
  radiusMeters: z.coerce.number().int().min(500).max(50000).default(5000),
  maxResults: z.coerce.number().int().min(1).max(20).default(10),
  mode: z.enum(["auto", "google_places", "demo"]).default("auto"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = huntSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Datos de búsqueda inválidos",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await runLeadHunt(parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error inesperado al ejecutar la búsqueda.",
      },
      { status: 500 }
    );
  }
}
