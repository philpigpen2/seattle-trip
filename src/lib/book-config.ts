/**
 * philiplaney.com/book settings.
 *
 * The three Google booking pages (philip.laney@gmail.com, Mon-Fri 10:00-17:00 ET) are public
 * links, so they live here. Phil's number and Zoom room are Vercel environment variables on the
 * seattle-trip project (this repo is public, so they never live in git). Change a value in
 * Vercel, then redeploy. An empty value is fine: the page says "I'll call you" /
 * "I'll send you a Zoom link" instead.
 */

export type Minutes = 15 | 30 | 60;

/** One Google booking page per length. An empty link shows that length as "Opening soon". */
export const BOOKING_LINKS: Record<Minutes, string> = {
  15:
    process.env.BOOK_LINK_15 ||
    "https://calendar.google.com/calendar/appointments/schedules/AcZssZ3T_tmAipUAptazGDhFtX1i4Eha4ot9HBaPPKy2QtffKQUUhuGVJBhlaRMKbzgiuC2vo702711s",
  30:
    process.env.BOOK_LINK_30 ||
    "https://calendar.google.com/calendar/appointments/schedules/AcZssZ32C4IYzbMFVuQtmIDJzzAShP0jpi4DNQnH3NyXe_HMh62eo8lLlTP8l6iVKrgig2XUDGlgU1es",
  60:
    process.env.BOOK_LINK_60 ||
    "https://calendar.google.com/calendar/appointments/schedules/AcZssZ0DoflhUuXTajHuP9XaKueo-ZoYnz1jaQT1WReCDeSd9gyeaux_aLNcbYoLjdjTqXiwWTDc8FBR",
};

/** Phil's WhatsApp number as shown, e.g. "+1 (470) 555-0100". The wa.me link is made from its digits. */
export const WHATSAPP = process.env.BOOK_WHATSAPP ?? "";
/** Phil's phone number as shown. The tel: link is made from its digits. */
export const PHONE = process.env.BOOK_PHONE ?? "";
/** The Zoom room for Zoom calls (full join link). */
export const ZOOM_URL = process.env.BOOK_ZOOM_URL ?? "";
