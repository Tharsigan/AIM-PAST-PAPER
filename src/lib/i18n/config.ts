export const locales = ["en", "ta"] as const;

export type Locale = (typeof locales)[number];

export const localeLabels: Record<
  Locale,
  { native: string; short: string; english: string }
> = {
  en: { native: "English", short: "EN", english: "English" },
  ta: { native: "தமிழ்", short: "தமிழ்", english: "Tamil" },
};

export function isLocale(value: string): value is Locale {
  return locales.some((locale) => locale === value);
}

export function getOtherLocale(locale: Locale): Locale {
  return locale === "en" ? "ta" : "en";
}
