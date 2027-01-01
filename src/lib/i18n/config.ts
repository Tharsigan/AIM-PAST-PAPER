export const locales = ["en", "ta"] as const;

export type Locale = (typeof locales)[number];

export function isLocale(value: string): value is Locale {
  return locales.some((locale) => locale === value);
}

export function getOtherLocale(locale: Locale): Locale {
  return locale === "en" ? "ta" : "en";
}
