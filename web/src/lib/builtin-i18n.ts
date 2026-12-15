import { useMemo } from "react";

import { useTranslations } from "next-intl";

import en from "../../messages/en.json";
import toolSources from "./builtin-tool-sources.json";

// 기본 차단 규칙 이름·자산 규칙 메모·도구 설명은 DB 시드 데이터라 언어별로 둘 수 없다.
// 화면에서만 메시지 파일(web/messages/*.json 의 builtinRules, builtinAssetNotes, builtinTools)로
// 번역하고, DB 값이 시드 원문과 다르면(사용자가 고친 값, 코드에서 바뀐 설명) 그대로 보여 준다.
// 도구 설명 DB 값은 모델에게 전달되는 지침이므로 편집 폼에는 번역문을 넣지 않는다.
// 원문에 중괄호가 있어 ICU 파싱을 거치지 않도록 t.raw 로 읽는다.

function keysByLabel(labels: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(labels).map(([key, label]) => [label, key]));
}

// The English catalog matches the default seed text. Match it exactly so
// custom rules and notes keep their original wording.
const RULE_KEYS = keysByLabel(en.builtinRules);
const ASSET_NOTE_KEYS = keysByLabel(en.builtinAssetNotes);
const TOOL_SOURCES: Record<string, string> = toolSources;

// Translate report headings for display only. Copies and exports keep the source.
const REPORT_HEADING_KEYS = keysByLabel(en.builtinReportHeadings);

export function useBuiltinLabels() {
  const tRule = useTranslations("builtinRules");
  const tNote = useTranslations("builtinAssetNotes");
  const tTool = useTranslations("builtinTools");
  const tHeading = useTranslations("builtinReportHeadings");

  return useMemo(() => {
    const ruleName = (name: string): string => {
      const key = RULE_KEYS[name];
      return key && tRule.has(key) ? (tRule.raw(key) as string) : name;
    };

    const assetNote = (note: string): string => {
      const key = ASSET_NOTE_KEYS[note];
      return key && tNote.has(key) ? (tNote.raw(key) as string) : note;
    };

    const toolDescription = (tool: { key: string; system: boolean; description: string }): string => {
      if (tool.system && TOOL_SOURCES[tool.key] === tool.description && tTool.has(tool.key)) {
        return tTool.raw(tool.key) as string;
      }
      return tool.description;
    };

    // 코드 블록 안의 줄은 증거 원문이므로 건드리지 않는다.
    const reportHeadings = (markdown: string): string => {
      let inFence = false;
      return markdown
        .split("\n")
        .map((line) => {
          if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
          if (inFence) return line;
          const match = /^(#{1,6}\s+)(.+?)\s*$/.exec(line);
          const key = match && REPORT_HEADING_KEYS[match[2]];
          return match && key ? match[1] + (tHeading.raw(key) as string) : line;
        })
        .join("\n");
    };

    return { ruleName, assetNote, toolDescription, reportHeadings };
  }, [tRule, tNote, tTool, tHeading]);
}
