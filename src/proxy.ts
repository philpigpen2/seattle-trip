import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isProtectedRoute = createRouteMatcher(["/trip(.*)", "/api/(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect({
      unauthenticatedUrl: new URL("/sign-in", req.url).toString(),
    });
  }
  return NextResponse.next();
});

export const config = {
  // /book (Phil's public booking page and its routes) skips Clerk entirely.
  matcher: ["/((?!.*\\..*|_next|book(?:/|$)).*)", "/", "/(api|trpc)(.*)"],
};
