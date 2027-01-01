import en from "./en";
import ta from "./ta";
import type { Locale } from "../config";

export const messages = { en, ta };

export function getMessages(locale: Locale) {
  return messages[locale];
}
