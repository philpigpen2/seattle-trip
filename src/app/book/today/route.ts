import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { AVAILABILITY } from "@/lib/book-config";
import { bookedEvents, connected } from "@/lib/book-google";
import { wallToInstant } from "@/lib/book-slots";

export const dynamic = "force-dynamic";

/**
 * GET /book/today: the morning feed for Cedric's briefing. Calls booked through this page for one
 * day in Phil's zone (default today; ?date=YYYY-MM-DD for another), who, when, how.
 * Guarded: header "Authorization: Bearer <BOOK_FEED_KEY>" (Vercel env on seattle-trip; Cedric's
 * copy lives on the Studio at ~/private/book-page/.feed-key, chmod 600).
 * "connected": false means Phil's Google connection has dropped and the page is not taking bookings.
 */
export async function GET(req: Request) {
  const want = process.env.BOOK_FEED_KEY ?? "";
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const h = (s: string) => createHash("sha256").update(s).digest();
  if (!want || !timingSafeEqual(h(want), h(got))) return NextResponse.json({ error: "unauthorised" }, { status: 401 });

  const zone = AVAILABILITY.timeZone;
  const asked = new URL(req.url).searchParams.get("date");
  const date = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(new Date());
  const [y, m, d] = date.split("-").map(Number);
  const from = wallToInstant(y, m, d, 0, 0, zone);
  const to = wallToInstant(y, m, d + 1, 0, 0, zone);

  if (!(await connected())) return NextResponse.json({ connected: false, date, timeZone: zone, calls: [] }, { headers: { "Cache-Control": "no-store" } });

  try {
    const time = new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", minute: "2-digit" });
    const calls = (await bookedEvents(from, to)).map((e) => {
      const p = e.extendedProperties?.private ?? {};
      const guest = e.attendees?.find((a) => !a.self);
      const start = e.start?.dateTime ?? "";
      return {
        start,
        time: start ? time.format(new Date(start)) : "",
        minutes: Number(p.minutes) || null,
        name: p.name ?? guest?.displayName ?? "",
        email: guest?.email ?? "",
        how: p.mode ?? "",
        phone: p.phone || null,
        guestResponse: guest?.responseStatus ?? null,
        title: e.summary ?? "",
      };
    });
    return NextResponse.json({ connected: true, date, timeZone: zone, calls }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("book/today:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
