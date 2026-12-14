export const mentionKinds = [
  { kind: "finding", label: "Finding", alias: "finding" },
  { kind: "asset", label: "Asset", alias: "asset" },
  { kind: "company", label: "Company", alias: "company" },
  { kind: "endpoint", label: "Endpoint", alias: "api" },
  { kind: "ip", label: "IP", alias: "ip" },
  { kind: "app", label: "App", alias: "app" },
  { kind: "root_domain", label: "Domain", alias: "domain" },
  { kind: "subdomain", label: "Subdomain", alias: "subdomain" },
  { kind: "service", label: "Service", alias: "service" },
] as const;

export type MentionKind = (typeof mentionKinds)[number]["kind"];
export interface ChatMention {
  kind: MentionKind;
  id: number;
  label: string;
  description: string;
}

export function activeMention(value: string, caret: number) {
  const before = value.slice(0, caret);
  const start = before.lastIndexOf("@");
  if (start < 0 || (start > 0 && /[\w.+/-]/.test(before[start - 1]))) return null;
  const query = before.slice(start + 1);
  if (/[[\]\r\n@]/.test(query) || query.length > 220) return null;
  return { start, end: caret, query };
}

export function mentionSearch(query: string) {
  const text = query.trimStart().toLowerCase();
  for (const item of mentionKinds) {
    for (const alias of [item.label.toLowerCase(), item.alias]) {
      if (text === alias || text.startsWith(`${alias} `)) {
        return { kind: item.kind, query: query.trimStart().slice(alias.length).trim(), categories: [] };
      }
    }
  }
  const categories = mentionKinds.filter(
    (item) => item.label.toLowerCase().startsWith(text) || item.alias.startsWith(text),
  );
  return { kind: "" as const, query: query.trim(), categories };
}

export function mentionToken(item: ChatMention) {
  const kind = mentionKinds.find((entry) => entry.kind === item.kind)?.label ?? "Asset";
  const label = item.label
    .replace(/[[\]]/g, (char) => (char === "[" ? "(" : ")"))
    .replace(/\s+/g, " ")
    .slice(0, 100);
  return `@[${kind}#${item.id} ${label}]`;
}

export interface SelectedMention {
  token: string;
  kind: MentionKind;
  id: string;
  text: string;
  start: number;
}

// Earlier drafts used localized wire labels. Resolve them on read without
// changing token offsets. All new tokens use the English labels above.
const wireKinds = new Map<string, MentionKind>([
  ...mentionKinds.map(({ label, kind }) => [label, kind] as const),
  ["\u6f0f\u6d1e", "finding"],
  ["\u8d44\u4ea7", "asset"],
  ["\u4f01\u4e1a", "company"],
  ["\u63a5\u53e3", "endpoint"],
  ["\u5e94\u7528", "app"],
  ["\u57df\u540d", "root_domain"],
  ["\u5b50\u57df\u540d", "subdomain"],
  ["\u670d\u52a1", "service"],
]);

export function selectedMentions(value: string): SelectedMention[] {
  const selected: SelectedMention[] = [];
  for (const match of value.matchAll(/@\[([\p{L}]+)#([0-9]+)(?: ([^\]\r\n]*))?\]/gu)) {
    const kind = wireKinds.get(match[1]);
    if (kind) selected.push({ token: match[0], kind, id: match[2], text: match[3] ?? "", start: match.index });
  }
  return selected;
}
