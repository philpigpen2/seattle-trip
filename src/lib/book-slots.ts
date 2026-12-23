import type { Availability, Minutes } from "./book-config";

/** A busy block, epoch milliseconds. */
export type Busy = { start: number; end: number };

const MIN = 60_000;
const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

/** Offset of `zone` from UTC at instant `at`, in ms (positive east of Greenwich). */
function zoneOffset(at: number, zone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(at));
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second"));
  return asUtc - Math.floor(at / 1000) * 1000;
}

/** The instant when the wall clock in `zone` reads y-m-d hh:mm (DST-safe). */
export function wallToInstant(y: number, m: number, d: number, hh: number, mm: number, zone: string): number {
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const first = guess - zoneOffset(guess, zone);
  return guess - zoneOffset(first, zone);
}

/** Today's calendar date in `zone`. */
function todayIn(zone: string, now: number): { y: number; m: number; d: number } {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(new Date(now)).split("-").map(Number);
  return { y, m, d };
}

const hm = (s: string) => {
  const [h, m] = s.split(":").map(Number);
  return { h, m };
};

/**
 * Every bookable start time (epoch ms) for a call of `length` minutes: inside the weekly
 * windows, at least minNoticeHours from now, within maxDaysAhead, and with bufferMinutes clear
 * of every busy block on both sides. Starts fall on the quarter hour for 15-minute calls and on
 * the half hour otherwise.
 */
export function openSlots(a: Availability, busy: Busy[], length: Minutes, now: number): number[] {
  const step = length === 15 ? 15 : 30;
  const earliest = now + a.minNoticeHours * 60 * MIN;
  const latest = now + a.maxDaysAhead * 24 * 60 * MIN;
  const buffer = a.bufferMinutes * MIN;
  const { y, m, d } = todayIn(a.timeZone, now);
  const out: number[] = [];

  for (let i = 0; i <= a.maxDaysAhead; i++) {
    const date = new Date(Date.UTC(y, m - 1, d + i));
    const [dy, dm, dd] = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
    for (const [from, to] of a.weekly[DAY_KEYS[date.getUTCDay()]] ?? []) {
      const f = hm(from);
      const t = hm(to);
      const windowEnd = wallToInstant(dy, dm, dd, t.h, t.m, a.timeZone);
      for (
        let start = wallToInstant(dy, dm, dd, f.h, f.m, a.timeZone);
        start + length * MIN <= windowEnd;
        start += step * MIN
      ) {
        if (start < earliest || start > latest) continue;
        const end = start + length * MIN;
        const clash = busy.some((b) => b.start < end + buffer && b.end > start - buffer);
        if (!clash) out.push(start);
      }
    }
  }
  return out;
}
