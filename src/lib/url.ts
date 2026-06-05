import type { Locale } from "./types";

export function localePath(
  locale: Locale,
  ...segments: Array<string | null | undefined>
): string {
  const tail = segments
    .filter((s) => s != null && s !== "")
    .map((s) => String(s))
    .join("/");
  if (locale === "hi") {
    return tail ? `/${tail}` : "/";
  }
  return tail ? `/en/${tail}` : "/en";
}

export function homePath(locale: Locale): string {
  return localePath(locale);
}
