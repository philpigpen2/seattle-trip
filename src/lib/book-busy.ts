import { AVAILABILITY, SAMPLE } from "./book-config";
import { wallToInstant, type Busy } from "./book-slots";

const DAY = 86_400_000;

/**
 * Busy time across Phil's calendars between `from` and `to` (epoch ms).
 * Sample mode makes up a believable week. The Google free/busy connection is not built yet:
 * until it is, this throws and the page says booking opens soon.
 */
export async function getBusy(from: number, to: number): Promise<Busy[]> {
  if (SAMPLE) return sampleBusy(from, to);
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
