import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { get, put } from "@vercel/blob";
import { CALENDARS } from "./book-config";
import type { Busy } from "./book-slots";

/**
 * Phil's Google Calendar connection for philiplaney.com/book.
 *
 * One OAuth connection on philip.laney@gmail.com. The refresh token is written by
 * /book/oauth/callback into the PRIVATE Vercel Blob store "book-page-private" (connected to
 * seattle-trip; BLOB_READ_WRITE_TOKEN is set by Vercel), AES-256-GCM encrypted with a key derived
 * from GOOGLE_CLIENT_SECRET. It is never in git, never logged, never returned by any route.
 * To disconnect: revoke "Phil's booking page" at https://myaccount.google.com/permissions
 * (the page then says booking opens soon), or delete the blob book/google-token.json.
 */

export const OWNER_EMAIL = "philip.laney@gmail.com";
export const SCOPES = [
  "openid",
  "email", // only to prove at connect time that the account is Phil's
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/calendar.events",
];

const TOKEN_PATH = "book/google-token.json";
const CAL = "https://www.googleapis.com/calendar/v3";

export const clientId = () => process.env.GOOGLE_CLIENT_ID ?? "";
const clientSecret = () => process.env.GOOGLE_CLIENT_SECRET ?? "";
/** The OAuth client exists in Vercel env (both halves). */
export const oauthConfigured = () => Boolean(clientId() && clientSecret());

function key(): Buffer {
  return Buffer.from(hkdfSync("sha256", clientSecret(), "philiplaney-book", "google-refresh-token-v1", 32));
}

function seal(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), ct].map((b) => b.toString("base64url")).join(".");
}

function open(sealed: string): string {
  const [iv, tag, ct] = sealed.split(".").map((s) => Buffer.from(s, "base64url"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(ct), d.final()]).toString("utf8");
}

let refreshCache: { token: string; at: number } | null = null;

/** Saves the refresh token (encrypted, private blob). Called only by the OAuth callback. */
export async function saveRefreshToken(refreshToken: string, email: string): Promise<void> {
  const body = JSON.stringify({ v: 1, email, savedAt: new Date().toISOString(), sealed: seal(refreshToken) });
  await put(TOKEN_PATH, body, {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60,
  });
  refreshCache = { token: refreshToken, at: Date.now() };
  accessCache = null;
}

/** The stored refresh token, or null when Phil has not connected (or the store is missing). */
async function refreshToken(): Promise<string | null> {
  if (refreshCache && Date.now() - refreshCache.at < 5 * 60_000) return refreshCache.token;
  if (!oauthConfigured() || !process.env.BLOB_READ_WRITE_TOKEN) return null;
  const r = await get(TOKEN_PATH, { access: "private", useCache: false }).catch(() => null);
  if (!r || !r.stream) return null;
  const j = JSON.parse(await new Response(r.stream).text()) as { sealed?: string };
  if (!j.sealed) return null;
  const token = open(j.sealed);
  refreshCache = { token, at: Date.now() };
  return token;
}

/** True when the page can use Phil's calendar for real. */
export async function connected(): Promise<boolean> {
  try {
    return Boolean(await refreshToken());
  } catch {
    return false;
  }
}

let accessCache: { token: string; until: number } | null = null;

async function accessToken(): Promise<string> {
  if (accessCache && Date.now() < accessCache.until) return accessCache.token;
  const rt = await refreshToken();
  if (!rt) throw new Error("Google Calendar is not connected");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: rt,
      client_id: clientId(),
      client_secret: clientSecret(),
    }),
    cache: "no-store",
  });
  const j = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !j.access_token) {
    refreshCache = null;
    throw new Error(`Google token refresh failed: ${j.error ?? res.status}`); // error code only, never the token
  }
  accessCache = { token: j.access_token, until: Date.now() + ((j.expires_in ?? 3600) - 120) * 1000 };
  return j.access_token;
}

async function gcal<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${CAL}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(`Google Calendar ${init?.method ?? "GET"} ${path.split("?")[0]}: ${res.status} ${j.error?.message ?? ""}`);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/**
 * Busy time on the three calendars (CALENDARS.busy) between `from` and `to`. Fails closed: if
 * Google reports an error for any calendar, this throws rather than offer a time that may clash.
 */
export async function googleBusy(from: number, to: number): Promise<Busy[]> {
  const out: Busy[] = [];
  const CHUNK = 30 * 86_400_000;
  for (let a = from; a < to; a += CHUNK) {
    const b = Math.min(to, a + CHUNK);
    const j = await gcal<{
      calendars: Record<string, { busy?: { start: string; end: string }[]; errors?: { reason: string }[] }>;
    }>("/freeBusy", {
      method: "POST",
      body: JSON.stringify({
        timeMin: new Date(a).toISOString(),
        timeMax: new Date(b).toISOString(),
        items: CALENDARS.busy.map((id) => ({ id })),
      }),
    });
    for (const id of CALENDARS.busy) {
      const c = j.calendars?.[id];
      if (!c || c.errors?.length) throw new Error(`free/busy unavailable for ${id}: ${c?.errors?.map((e) => e.reason).join(",") ?? "missing"}`);
      for (const x of c.busy ?? []) out.push({ start: Date.parse(x.start), end: Date.parse(x.end) });
    }
  }
  return out;
}

export type Booking = {
  mode: "whatsapp" | "phone" | "zoom";
  minutes: number;
  start: number;
  name: string;
  email: string;
  phone: string;
  note: string;
};

type GEvent = {
  id: string;
  created?: string;
  status?: string;
  summary?: string;
  start?: { dateTime?: string };
  end?: { dateTime?: string };
  attendees?: { email?: string; displayName?: string; responseStatus?: string; self?: boolean }[];
  extendedProperties?: { private?: Record<string, string> };
};

const HOW = { whatsapp: "WhatsApp", phone: "Phone", zoom: "Zoom" } as const;

/**
 * Puts the call on Phil (Personal) with the visitor as guest; Google emails them the invite
 * (sendUpdates=all). Then, so two people who submit in the same second can't both keep one slot,
 * it looks for another booking-page call overlapping this one; the later-created one removes itself
 * and reports "taken".
 */
export async function insertBooking(b: Booking, ctx: { zoomUrl: string; philPhone: string; bufferMinutes: number }): Promise<"booked" | "taken"> {
  const end = b.start + b.minutes * 60_000;
  const how =
    b.mode === "zoom"
      ? `Zoom: ${ctx.zoomUrl || "Phil will send the link."}`
      : b.mode === "whatsapp"
        ? `WhatsApp: Phil will call ${b.name} on ${b.phone}.${ctx.philPhone ? ` Phil's number: ${ctx.philPhone}.` : ""}`
        : `Phone: Phil will ring ${b.name} on ${b.phone}.${ctx.philPhone ? ` Phil's number: ${ctx.philPhone}.` : ""}`;
  const description = [how, b.note ? `\nWhat ${b.name} would like to talk about:\n${b.note}` : "", "\nPlans change? Just decline this invite.", "\nBooked at philiplaney.com/book"].join("\n");

  const ev = await gcal<GEvent>(`/calendars/${encodeURIComponent(CALENDARS.bookInto)}/events?sendUpdates=all`, {
    method: "POST",
    body: JSON.stringify({
      summary: `${b.name} and Phil (${HOW[b.mode]}, ${b.minutes} min)`,
      description,
      location: b.mode === "zoom" ? ctx.zoomUrl || undefined : `${HOW[b.mode]}: ${b.phone}`,
      start: { dateTime: new Date(b.start).toISOString() },
      end: { dateTime: new Date(end).toISOString() },
      attendees: [{ email: b.email, displayName: b.name }],
      guestsCanModify: false,
      guestsCanInviteOthers: false,
      extendedProperties: {
        private: { bookPage: "1", mode: b.mode, minutes: String(b.minutes), name: b.name, phone: b.phone },
      },
    }),
  });

  const buf = ctx.bufferMinutes * 60_000;
  const others = (await bookedEvents(b.start - buf - 60 * 60_000, end + buf)).filter(
    (o) =>
      o.id !== ev.id &&
      Date.parse(o.start?.dateTime ?? "") < end + buf &&
      Date.parse(o.end?.dateTime ?? "") > b.start - buf,
  );
  const mine = [Date.parse(ev.created ?? "") || 0, ev.id] as const;
  const beaten = others.some((o) => {
    const c = Date.parse(o.created ?? "") || 0;
    return c < mine[0] || (c === mine[0] && o.id < mine[1]);
  });
  if (beaten) {
    await gcal(`/calendars/${encodeURIComponent(CALENDARS.bookInto)}/events/${encodeURIComponent(ev.id)}?sendUpdates=all`, {
      method: "DELETE",
    }).catch((e) => console.error("book: could not remove duplicate booking", e instanceof Error ? e.message : e));
    return "taken";
  }
  return "booked";
}

/** Calls made through this page (tagged bookPage=1) starting between `from` and `to`. */
export async function bookedEvents(from: number, to: number): Promise<GEvent[]> {
  const q = new URLSearchParams({
    timeMin: new Date(from).toISOString(),
    timeMax: new Date(to).toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    privateExtendedProperty: "bookPage=1",
    maxResults: "250",
  });
  const j = await gcal<{ items?: GEvent[] }>(`/calendars/${encodeURIComponent(CALENDARS.bookInto)}/events?${q}`);
  return (j.items ?? []).filter((e) => e.status !== "cancelled");
}

export type { GEvent };
