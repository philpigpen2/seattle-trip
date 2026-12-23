import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { OWNER_EMAIL, SCOPES, clientId, oauthConfigured } from "@/lib/book-google";
import { page, redirectUri } from "../shared";

export const dynamic = "force-dynamic";

/**
 * GET /book/oauth/start: Phil opens this once and clicks Allow. Sends him to Google's consent
 * screen for philip.laney@gmail.com; Google returns to /book/oauth/callback.
 */
export async function GET(req: Request) {
  if (!oauthConfigured()) {
    return new NextResponse(page("Not ready yet", "The Google sign-in is not set up on this site yet. Nothing to do here for now."), {
      status: 503,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }
  const state = randomBytes(24).toString("base64url");
  const q = new URLSearchParams({
    client_id: clientId(),
    redirect_uri: redirectUri(req),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    login_hint: OWNER_EMAIL,
    state,
  });
  const res = NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${q}`);
  res.cookies.set("book_oauth_state", state, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/book/oauth",
    maxAge: 600,
  });
  return res;
}
