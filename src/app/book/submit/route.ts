import { NextResponse } from "next/server";
import { AVAILABILITY, LENGTHS, SAMPLE, type Minutes } from "@/lib/book-config";
import { getBusy } from "@/lib/book-busy";
import { openSlots } from "@/lib/book-slots";

export const dynamic = "force-dynamic";

type Body = {
  mode?: string;
  length?: number;
  start?: string;
  name?: string;
  email?: string;
  phone?: string;
  note?: string;
};

/**
 * POST /book/submit: re-checks the slot is still open, then books it.
 * Sample mode books nothing. The Google event insert (with the visitor as guest) is not built
 * yet; until it is, a real request gets 503 and the page says booking opens soon.
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Body;
  const length = Number(b.length) as Minutes;
  const start = Date.parse(b.start ?? "");
  const name = (b.name ?? "").trim();
  const email = (b.email ?? "").trim();
  const phone = (b.phone ?? "").trim();
  const needsPhone = b.mode === "whatsapp" || b.mode === "phone";

  if (!["whatsapp", "phone", "zoom"].includes(b.mode ?? "")) return bad("Pick WhatsApp, phone or Zoom.");
  if (!LENGTHS.includes(length) || !Number.isFinite(start)) return bad("Pick a time.");
  if (!name || name.length > 120) return bad("Add your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return bad("Check your email address.");
  if (needsPhone && phone.replace(/\D/g, "").length < 7) return bad("Add a number Phil can ring.");
  if ((b.note ?? "").length > 2000) return bad("That note is a bit long.");

  const now = Date.now();
  let busy;
  try {
    busy = await getBusy(start - 86_400_000, start + 86_400_000);
  } catch (e) {
    console.error("book/submit:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
  if (!openSlots(AVAILABILITY, busy, length, now).includes(start)) {
    return NextResponse.json({ error: "taken" }, { status: 409 });
  }

  if (SAMPLE) return NextResponse.json({ ok: true, sample: true });
  return NextResponse.json({ error: "unavailable" }, { status: 503 });
}

const bad = (error: string) => NextResponse.json({ error }, { status: 400 });
