import { NextResponse, type NextRequest } from "next/server";

/** Gives each browser an anonymous id, so saved rows are not shared between visitors. */
export function middleware(request: NextRequest) {
  const response = NextResponse.next();
  if (!request.cookies.has("gs_workspace")) {
    response.cookies.set("gs_workspace", crypto.randomUUID(), { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  }
  return response;
}

export const config = { matcher: ["/((?!api|_next|favicon.ico).*)"] };
