import { NextResponse } from "next/server";
import { checkBotId } from "botid/server";
import { AVAILABILITY, LENGTHS, PHONE, WHATSAPP, ZOOM_URL, type Minutes } from "@/lib/book-config";
import { busySource, getBusy } from "@/lib/book-busy";
import { insertBooking } from "@/lib/book-google";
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
 * POST /book/submit: invisible bot check (Vercel BotID), re-checks the slot against live
 * free/busy, then puts the call on Phil (Personal) with the visitor as guest (Google sends the
 * invite). Sample mode (not connected, BOOK_SAMPLE=1) books nothing. Not connected and not
 * sample: 503, and the page says booking opens soon.
 */
export async function POST(req: Request) {
  const bot = await checkBotId();
  if (bot.isBot) return NextResponse.json({ error: "That didn't go through. Please try again." }, { status: 403 });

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
  const source = await busySource();
  try {
    busy = await getBusy(start - 86_400_000, start + 86_400_000, source);
  } catch (e) {
    console.error("book/submit:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
  if (!openSlots(AVAILABILITY, busy, length, now).includes(start)) {
    return NextResponse.json({ error: "taken" }, { status: 409 });
  }

  if (source === "sample") return NextResponse.json({ ok: true, sample: true });

  try {
    const r = await insertBooking(
      { mode: b.mode as "whatsapp" | "phone" | "zoom", minutes: length, start, name, email, phone: needsPhone ? phone : "", note: (b.note ?? "").trim() },
      { zoomUrl: ZOOM_URL, philPhone: b.mode === "whatsapp" ? WHATSAPP : PHONE, bufferMinutes: AVAILABILITY.bufferMinutes },
    );
    if (r === "taken") return NextResponse.json({ error: "taken" }, { status: 409 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("book/submit insert:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}

const bad = (error: string) => NextResponse.json({ error }, { status: 400 });
