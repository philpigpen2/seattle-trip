/**
 * The OAuth redirect URI for the host this request came in on, so the same code works on
 * philiplaney.com and on the branch preview. Each host used must be listed as an authorised
 * redirect URI on the Google OAuth client.
 */
export function redirectUri(req: Request): string {
  if (process.env.VERCEL_ENV === "production") return "https://philiplaney.com/book/oauth/callback";
  const u = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? u.host;
  const proto = host.startsWith("localhost") ? "http" : "https";
  return `${proto}://${host}/book/oauth/callback`;
}

/** A plain, noindex page for Phil (light look, no secrets). */
export function page(title: string, body: string): string {
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>body{margin:0;background:#FAF9F5;color:#1F1E1D;font:17px/1.5 system-ui,-apple-system,sans-serif;display:grid;place-items:center;min-height:100vh}main{max-width:30rem;padding:2rem}h1{font-size:1.6rem;margin:0 0 .5rem}p{color:#5E5D59;margin:0}</style></head>
<body><main><h1>${esc(title)}</h1><p>${esc(body)}</p></main></body></html>`;
}
