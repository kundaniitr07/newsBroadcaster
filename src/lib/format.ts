import type { Locale } from "./types";

const HI_MONTHS = [
  "जनवरी",
  "फ़रवरी",
  "मार्च",
  "अप्रैल",
  "मई",
  "जून",
  "जुलाई",
  "अगस्त",
  "सितंबर",
  "अक्टूबर",
  "नवंबर",
  "दिसंबर",
];

const EN_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function formatDate(iso: string, locale: Locale): string {
  const d = new Date(iso);
  const day = d.getUTCDate();
  const month = (locale === "hi" ? HI_MONTHS : EN_MONTHS)[d.getUTCMonth()];
  const year = d.getUTCFullYear();
  return locale === "hi" ? `${day} ${month} ${year}` : `${month} ${day}, ${year}`;
}
