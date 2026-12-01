import { SupportedLanguage } from "./types";
import { DocsViewLocale } from "./docs/types";
import { DOCS_ES } from "./docs/es";
import { DOCS_EN } from "./docs/en";
import { DOCS_PT } from "./docs/pt";
import { DOCS_FR } from "./docs/fr";
import { DOCS_DE } from "./docs/de";
import { DOCS_JA } from "./docs/ja";

export * from "./docs/types";

export const DOCS_LOCALES: Record<SupportedLanguage, DocsViewLocale> = {
  es: DOCS_ES,
  en: DOCS_EN,
  pt: DOCS_PT,
  fr: DOCS_FR,
  de: DOCS_DE,
  ja: DOCS_JA,
};
