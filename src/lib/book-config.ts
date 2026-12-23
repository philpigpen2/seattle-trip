/**
 * philiplaney.com/book settings.
 *
 * AVAILABILITY is when Phil takes calls. To change it, edit DEFAULT_AVAILABILITY below and redeploy,
 * or set the Vercel env var BOOK_AVAILABILITY (same JSON shape) on the seattle-trip project and
 * redeploy. The page never states these hours. It only offers the open times they produce.
 *
 * Phil's number and Zoom room are Vercel env vars (this repo is public, so they never live in git).
 */

export type Minutes = 15 | 30 | 60;
export const LENGTHS: Minutes[] = [15, 30, 60];

type Day = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export type Availability = {
  /** The zone the weekly hours are written in. */
  timeZone: string;
  /** Per weekday, a list of [start, end] wall-clock windows, "HH:MM" 24h. Empty = no calls. */
  weekly: Record<Day, [string, string][]>;
  /** No booking sooner than this. */
  minNoticeHours: number;
  /** No booking further ahead than this. */
  maxDaysAhead: number;
  /** Free time kept before and after every call and every busy block. */
  bufferMinutes: number;
};

const DEFAULT_AVAILABILITY: Availability = {
  timeZone: "America/New_York",
  weekly: {
    mon: [["10:00", "17:00"]],
    tue: [["10:00", "17:00"]],
    wed: [["10:00", "17:00"]],
    thu: [["10:00", "17:00"]],
    fri: [["10:00", "17:00"]],
    sat: [],
    sun: [],
  },
  minNoticeHours: 4,
  maxDaysAhead: 60,
  bufferMinutes: 15,
};

function readAvailability(): Availability {
  const raw = process.env.BOOK_AVAILABILITY;
  if (!raw) return DEFAULT_AVAILABILITY;
  try {
    return { ...DEFAULT_AVAILABILITY, ...(JSON.parse(raw) as Partial<Availability>) };
  } catch {
    console.error("BOOK_AVAILABILITY is not valid JSON; using the default.");
    return DEFAULT_AVAILABILITY;
  }
}

export const AVAILABILITY = readAvailability();

/**
 * Calendars whose busy time blocks a slot (all on philip.laney@gmail.com's Google account).
 * NOT the shared "Work" calendar: it holds Bethany's focus block. Bookings are written to the first.
 */
export const CALENDARS = {
  bookInto: "philip.laney@gmail.com",
  busy: [
    "philip.laney@gmail.com", // Phil (Personal)
    "54sf7vp5gj81v9oaae315345s0@group.calendar.google.com", // Home
    "phil@blended-teaching.com", // Phil (BT)
  ],
};

/**
 * Sample mode: made-up busy times and no real booking. For mockups and local runs only
 * (BOOK_SAMPLE=1). Ignored on Vercel production, whatever the env says.
 */
export const SAMPLE = process.env.BOOK_SAMPLE === "1" && process.env.VERCEL_ENV !== "production";

/** Phil's WhatsApp number as shown, e.g. "+1 (470) 555-0100". The wa.me link is made from its digits. */
export const WHATSAPP = process.env.BOOK_WHATSAPP ?? "";
/** Phil's phone number as shown. The tel: link is made from its digits. */
export const PHONE = process.env.BOOK_PHONE ?? "";
/** The Zoom room for Zoom calls (full join link). */
export const ZOOM_URL = process.env.BOOK_ZOOM_URL ?? "";
