// Supported display languages, in menu order.
export const LOCALES = ["en", "ko", "zh", "es", "ja"] as const;
export type Locale = (typeof LOCALES)[number];

// 기본 표시 언어는 영어다. 한국어·스페인어·일본어는 설정으로 전환하는 언어다. 빌드 시
// NEXT_PUBLIC_LOCALE 로 덮어쓸 수 있고, 실행 중에는 사용자가 설정 화면에서 고른 값(쿠키·localStorage)이 최종 결정권을 가진다.
export const DEFAULT_LOCALE: Locale = "en";

// 언어 선택기에 보여 주는 각 locale 의 자국어 표기. 어떤 언어로 보고 있든 자기 언어
// 이름은 그 언어로 읽혀야 하므로 번역 대상이 아니라 고정 표기로 둔다.
export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  ko: "한국어",
  zh: "中文",
  es: "Español",
  ja: "日本語",
};

// 사용자가 고른 표시 언어를 저장하는 키. 화면은 localStorage 값을 읽는다. 쿠키에도 같은
// 값을 써 두지만 지금은 읽는 곳이 없다(서버가 언어를 판별해야 할 때를 위해 남겨 둔다).
export const LOCALE_COOKIE = "artex_locale";
export const LOCALE_STORAGE_KEY = "artex_locale";

// 임의 문자열이 지원 locale 인지 좁혀 주는 가드.
export function isLocale(raw: unknown): raw is Locale {
  return typeof raw === "string" && (LOCALES as readonly string[]).includes(raw);
}

// A saved preference takes priority over the build default. Static exports
// can resolve the initial locale without reading cookies on the server.
export function resolveLocale(raw?: string | null): Locale {
  if (isLocale(raw)) return raw;
  const configured = process.env.NEXT_PUBLIC_LOCALE;
  return isLocale(configured) ? configured : DEFAULT_LOCALE;
}
