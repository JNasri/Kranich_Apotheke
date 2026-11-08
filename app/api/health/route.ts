import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    if (
      (process.env.AUTH_SECRET || "").length < 32 ||
      (process.env.PIN_LOOKUP_SECRET &&
        process.env.PIN_LOOKUP_SECRET.length < 32)
    )
      throw new Error("Not configured");
    const pharmacy = await prisma.pharmacy.findUnique({
      where: { slug: process.env.PHARMACY_SLUG || "apotheke" },
      select: { id: true },
    });
    if (!pharmacy) throw new Error("Not configured");
    return Response.json(
      { status: "ok" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { status: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
