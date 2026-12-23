import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { OWNER_EMAIL, clientId, googleBusy, oauthConfigured, saveRefreshToken } from "@/lib/book-google";
import { page, redirectUri } from "../shared";

export const dynamic = "force-dynamic";

const html = (title: string, body: string, status = 200) => {
  const res = new NextResponse(page(title, body), { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  res.cookies.delete({ name: "book_oauth_state", path: "/book/oauth" });
  return res;
};

/**
 * GET /book/oauth/callback: Google sends Phil back here after Allow. Checks the state cookie,
 * swaps the code for tokens server-side, proves the account is philip.laney@gmail.com, stores the
 * refresh token (encrypted, private blob; see src/lib/book-google.ts), checks the three calendars
 * can be read, and shows a plain "Connected" page. Nothing secret is shown or logged.
 */
export async function GET(req: NextRequest) {
  if (!oauthConfigured()) return html("Not ready yet", "The Google sign-in is not set up on this site yet.", 503);
  const u = new URL(req.url);
  if (u.searchParams.get("error")) return html("Not connected", "Google did not connect (you may have pressed Cancel). You can try again from the start link.", 400);

  const state = u.searchParams.get("state") ?? "";
  const cookie = req.cookies.get("book_oauth_state")?.value ?? "";
  if (!state || state.length !== cookie.length || !timingSafeEqual(Buffer.from(state), Buffer.from(cookie))) {
    return html("Link expired", "Please start again from the connect link.", 400);
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: u.searchParams.get("code") ?? "",
      client_id: clientId(),
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: redirectUri(req),
    }),
    cache: "no-store",
  });
  const t = (await res.json().catch(() => ({}))) as { refresh_token?: string; id_token?: string; scope?: string; error?: string };
  if (!res.ok) {
    console.error("book/oauth: code exchange failed:", t.error ?? res.status);
    return html("Not connected", "Google would not finish the sign-in. Please try again from the start link.", 502);
  }

  // The id_token came straight from Google over TLS, so its claims can be read without re-verifying the signature.
  const claims = (() => {
    try {
      return JSON.parse(Buffer.from((t.id_token ?? "").split(".")[1] ?? "", "base64url").toString()) as {
        email?: string;
        email_verified?: boolean;
        aud?: string;
      };
    } catch {
      return {};
    }
  })();
  if (claims.aud !== clientId() || !claims.email_verified || claims.email?.toLowerCase() !== OWNER_EMAIL) {
    return html("Wrong account", "This page can only be connected to Phil's own Google account. Nothing was saved.", 403);
  }
  const granted = (t.scope ?? "").split(" ");
  const need = ["https://www.googleapis.com/auth/calendar.freebusy", "https://www.googleapis.com/auth/calendar.events"];
  if (!need.every((s) => granted.includes(s))) {
    return html("Not connected", "Both calendar boxes need to be ticked on Google's screen. Please start again and tick both.", 400);
  }
  if (!t.refresh_token) {
    return html("Not connected", "Google did not give a long-lived connection. Please start again from the connect link.", 502);
  }

  await saveRefreshToken(t.refresh_token, OWNER_EMAIL);

  try {
    const now = Date.now();
    await googleBusy(now, now + 7 * 86_400_000);
  } catch (e) {
    console.error("book/oauth: saved, but free/busy check failed:", e instanceof Error ? e.message : e);
    return html(
      "Connected, with one gap",
      "Your Google account is connected, but one of the three calendars (Personal, Home, BT) could not be read, so the page will not offer times yet. Tell the Chief of Staff.",
    );
  }
  return html("Connected", "Your calendar is connected. The booking page now uses your real free time.");
}
