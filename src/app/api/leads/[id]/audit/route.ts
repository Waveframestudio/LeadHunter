import { NextResponse } from "next/server";
import { auditAndEnrichLead } from "@/lib/hunter/auditor";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const result = await auditAndEnrichLead(id);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Error auditando el lead.",
      },
      { status: 500 }
    );
  }
}
