// Set NEXT_PUBLIC_MOCK=1 at build time for a frontend-only Vercel demo. The prefix exposes the setting to the
// browser.
export const MOCK = process.env.NEXT_PUBLIC_MOCK === "1";
