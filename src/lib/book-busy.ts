import { AVAILABILITY, SAMPLE } from "./book-config";
import { wallToInstant, type Busy } from "./book-slots";
import { connected, googleBusy } from "./book-google";

const DAY = 86_400_000;

/** Where open times come from: Phil's real calendars, made-up sample times, or nowhere yet. */
export async function busySource(): Promise<"google" | "sample" | "none"> {
  if (await connected()) return "google";
  return SAMPLE ? "sample" : "none";
}

/**
 * Busy time across Phil's calendars between `from` and `to` (epoch ms).
 * Once Phil has connected Google (book/oauth/start), this is live free/busy on the three
 * calendars, whatever BOOK_SAMPLE says. Before that, sample mode (BOOK_SAMPLE=1, preview only)
 * makes up a believable week; otherwise this throws and the page says booking opens soon.
 */
export async function getBusy(from: number, to: number, source?: "google" | "sample" | "none"): Promise<Busy[]> {
  const s = source ?? (await busySource());
  if (s === "google") return googleBusy(from, to);
  if (s === "sample") return sampleBusy(from, to);
  throw new Error("Google Calendar is not connected yet");
}

/** Lunch every day, plus a few meetings that move around, in Phil's zone. */
function sampleBusy(from: number, to: number): Busy[] {
  const out: Busy[] = [];
  const zone = AVAILABILITY.timeZone;
  for (let t = from - DAY; t < to + DAY; t += DAY) {
    const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(new Date(t)).split("-").map(Number);
    const at = (h: number, mm = 0) => wallToInstant(y, m, d, h, mm, zone);
    const n = d + m * 31;
    out.push({ start: at(12), end: at(13) });
    if (n % 3 === 0) out.push({ start: at(14), end: at(15, 30) });
    if (n % 4 === 1) out.push({ start: at(10), end: at(11) });
    if (n % 5 === 2) out.push({ start: at(15, 30), end: at(17) });
  }
  return out;
}
