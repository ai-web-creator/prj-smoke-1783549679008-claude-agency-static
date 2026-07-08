export {
  default as i18n,
  initIntl,
  changeLanguage,
  languages,
  I18N_COOKIE_NAME,
} from "./i18n";
export type { Language, IntlResources } from "./i18n";
export { IntlProvider } from "./provider";
export type { RecursiveKeyOf } from "./types";
export { useTranslation, Trans } from "react-i18next";
