import { NextResponse } from "next/server";
import { AVAILABILITY, LENGTHS, type Minutes } from "@/lib/book-config";
import { getBusy } from "@/lib/book-busy";
import { openSlots } from "@/lib/book-slots";

export const dynamic = "force-dynamic";

/** GET /book/slots?length=30 → { slots: ISO start times }. Public (outside the Clerk-protected /api). */
export async function GET(req: Request) {
  const length = Number(new URL(req.url).searchParams.get("length")) as Minutes;
  if (!LENGTHS.includes(length)) return NextResponse.json({ error: "length must be 15, 30 or 60" }, { status: 400 });

  const now = Date.now();
  try {
    const busy = await getBusy(now, now + (AVAILABILITY.maxDaysAhead + 1) * 86_400_000);
    const slots = openSlots(AVAILABILITY, busy, length, now).map((t) => new Date(t).toISOString());
    return NextResponse.json({ slots }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("book/slots:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
