import { DEFAULT_LOCALE, type Locale, resolveLocale } from "@/i18n/config";

import packageJson from "../../package.json";

const productTitle = "ARTEX ULTRA ZERODAY edition";
const currentYear = new Date().getFullYear();

// Static tab titles and descriptions use the build locale.
const META_BY_LOCALE: Record<Locale, { title: string; description: string }> = {
  en: {
    title: productTitle,
    description: "An LLM-driven system console for autonomous penetration testing",
  },
  ko: {
    title: productTitle,
    description: "LLM 기반으로 자율 침투 테스트를 수행하는 시스템 콘솔",
  },
  zh: {
    title: productTitle,
    description: "LLM 驱动的自主渗透测试系统控制台",
  },
  es: {
    title: productTitle,
    description: "Una consola de sistema impulsada por LLM para pruebas de penetración autónomas",
  },
  ja: {
    title: productTitle,
    description: "LLM を活用して自律的にペネトレーションテストを行うシステムコンソール",
  },
};

export const APP_CONFIG = {
  name: productTitle,
  version: packageJson.version,
  copyright: `© ${currentYear}, ARTEX.`,
  meta: META_BY_LOCALE[resolveLocale()] ?? META_BY_LOCALE[DEFAULT_LOCALE],
};
