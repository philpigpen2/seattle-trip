/**
 * philiplaney.com/book settings. Each value is one Vercel environment variable on the
 * seattle-trip project (this repo is public, so Phil's numbers never live in git).
 * Change a value in Vercel, then redeploy. An empty value is fine: the page says
 * "Phil will call you" / "Phil will send a Zoom link" instead.
 */

export type Minutes = 15 | 30 | 60;

/** One Google booking page per length (philip.laney@gmail.com, Mon-Fri 10:00-17:00 ET). */
export const BOOKING_LINKS: Record<Minutes, string> = {
  15: process.env.BOOK_LINK_15 ?? "",
  30:
    process.env.BOOK_LINK_30 ||
    "https://calendar.google.com/calendar/appointments/schedules/AcZssZ32C4IYzbMFVuQtmIDJzzAShP0jpi4DNQnH3NyXe_HMh62eo8lLlTP8l6iVKrgig2XUDGlgU1es",
  60: process.env.BOOK_LINK_60 ?? "",
};

/** Phil's WhatsApp number, e.g. +14045551234. Empty until Phil gives it. */
export const WHATSAPP = process.env.BOOK_WHATSAPP ?? "";
/** Phil's phone number, shown as written. Empty until Phil gives it. */
export const PHONE = process.env.BOOK_PHONE ?? "";
/** Phil's personal Zoom link. Empty until Phil gives it. */
export const ZOOM_URL = process.env.BOOK_ZOOM_URL ?? "";
