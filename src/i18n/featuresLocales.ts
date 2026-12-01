import { SupportedLanguage } from "./types";
import { FeaturesViewLocale } from "./features/types";
import { FEATURES_ES } from "./features/es";
import { FEATURES_EN } from "./features/en";
import { FEATURES_PT } from "./features/pt";
import { FEATURES_FR } from "./features/fr";
import { FEATURES_DE } from "./features/de";
import { FEATURES_JA } from "./features/ja";

export * from "./features/types";

export const FEATURES_LOCALES: Record<SupportedLanguage, FeaturesViewLocale> = {
  es: FEATURES_ES,
  en: FEATURES_EN,
  pt: FEATURES_PT,
  fr: FEATURES_FR,
  de: FEATURES_DE,
  ja: FEATURES_JA,
};
