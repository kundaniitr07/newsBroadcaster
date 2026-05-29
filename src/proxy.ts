import { NextResponse, type NextRequest } from "next/server";

const LOCALES = ["hi", "en"] as const;
const DEFAULT_LOCALE = "hi";

function pickLocale(request: NextRequest): string {
  const accept = request.headers.get("accept-language") ?? "";
  const wantsEnglish = accept.toLowerCase().startsWith("en");
  return wantsEnglish ? "en" : DEFAULT_LOCALE;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const hasLocale = LOCALES.some(
    (l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`)
  );
  if (hasLocale) return NextResponse.next();

  const locale = pickLocale(request);
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next|api|admin|uploads|.*\\.[a-zA-Z0-9]+$).*)"],
};
