import type { Locale } from "@/lib/i18n/config";

export type SegmentedOption = {
  optionNumber: number;
  text: string;
};

export type SegmentedQuestion = {
  questionNumber: string;
  displayOrder: number;
  kind: "mcq" | "structured" | "essay";
  marks: number | null;
  stemText: string;
  options: SegmentedOption[];
  mathExpressions: string[];
  hasDiagramHint: boolean;
  hasTableHint: boolean;
  confidenceScore: number;
};

export function detectLanguage(text: string): Locale {
  let tamilCount = 0;

  for (const char of text) {
    const code = char.charCodeAt(0);
    if (code >= 0x0b80 && code <= 0x0bff) {
      tamilCount += 1;
    }
  }

  return tamilCount >= 10 ? "ta" : "en";
}

export function extractMathExpressions(text: string): string[] {
  const expressions = new Set<string>();
  const displayRegex = /\$\$([\s\S]+?)\$\$/g;
  const inlineRegex = /\$([^$\n]+?)\$/g;

  for (const match of text.matchAll(displayRegex)) {
    const value = match[1]?.trim();
    if (value) expressions.add(value);
  }
  for (const match of text.matchAll(inlineRegex)) {
    const value = match[1]?.trim();
    if (value) expressions.add(value);
  }

  return Array.from(expressions);
}

export function parseAnswerKeyText(text: string): Map<string, number> {
  const map = new Map<string, number>();
  const lines = text.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Matches formats like: "1. (3)", "01 - 4", "Q12: 2", "15) (1)"
    const pairs = line.matchAll(
      /(?:^|\s)(?:Q)?(\d{1,2})\s*(?:[.):\-–—]\s*|\s+)\(?([1-5])\)?(?=\s|$|,|;)/gi,
    );
    for (const match of pairs) {
      const qNum = String(Number(match[1]));
      const opt = Number(match[2]);
      if (opt >= 1 && opt <= 5) {
        map.set(qNum, opt);
      }
    }
  }

  return map;
}

const diagramPattern =
  /\b(diagram|figure|fig\.|graph|circuit|sketch|shown below|shown above)\b|படம்|வரைபடம்/i;
const tablePattern = /\b(table|following data|values are given)\b|அட்டவணை/i;
const marksPattern = /[\[(]\s*(\d{1,3})\s*(?:marks?|m|புள்ளிகள்)\s*[\])]/i;

export function segmentPaperText(
  rawText: string,
  paperNumber: number,
): SegmentedQuestion[] {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    return [];
  }

  // Split on top-level question markers at line starts: "1.", "01.", "Q1.", "1)"
  const questionBlocks = normalized
    .split(/\n(?=(?:Q\s*)?\d{1,2}\s*[.)]\s+)/i)
    .map((block) => block.trim())
    .filter(Boolean);

  const results: SegmentedQuestion[] = [];

  questionBlocks.forEach((block, index) => {
    const headerMatch = block.match(/^(?:Q\s*)?(\d{1,2})\s*[.)]\s+([\s\S]*)$/i);
    if (!headerMatch) {
      return;
    }

    const questionNumber = String(Number(headerMatch[1]));
    const body = headerMatch[2].trim();
    const marksMatch = body.match(marksPattern);
    const marks = marksMatch ? Number(marksMatch[1]) : null;

    let stemText = body;
    const options: SegmentedOption[] = [];

    if (paperNumber === 1) {
      // Attempt to extract 5 MCQ options: (1) ... (5) or 1) ... 5)
      const optionMatches = Array.from(
        body.matchAll(
          /(?:^|\n|\s)\(([1-5])\)\s+([\s\S]*?)(?=(?:\n|\s)\([1-5]\)\s+|$)/g,
        ),
      );

      if (optionMatches.length >= 2) {
        const firstOptionIndex = optionMatches[0].index ?? body.length;
        stemText = body.slice(0, firstOptionIndex).trim();
        for (const match of optionMatches) {
          options.push({
            optionNumber: Number(match[1]),
            text: match[2].trim(),
          });
        }
      }
    }

    const kind: SegmentedQuestion["kind"] =
      paperNumber === 1
        ? "mcq"
        : /\([a-z]\)|\(i+\)/i.test(body)
          ? "structured"
          : "essay";

    const hasDiagramHint = diagramPattern.test(body);
    const hasTableHint = tablePattern.test(body);
    const mathExpressions = extractMathExpressions(body);

    let confidenceScore = 0.65;
    if (paperNumber === 1 && options.length === 5) {
      confidenceScore += 0.25;
    } else if (paperNumber === 1 && options.length > 0) {
      confidenceScore += 0.1;
    } else if (paperNumber > 1 && stemText.length > 30) {
      confidenceScore += 0.2;
    }
    if (hasDiagramHint) confidenceScore -= 0.15;
    if (stemText.length < 15) confidenceScore -= 0.2;
    confidenceScore = Math.max(
      0.1,
      Math.min(0.99, Number(confidenceScore.toFixed(3))),
    );

    results.push({
      questionNumber,
      displayOrder: index + 1,
      kind,
      marks: marks ?? (kind === "mcq" ? 1 : null),
      stemText,
      options,
      mathExpressions,
      hasDiagramHint,
      hasTableHint,
      confidenceScore,
    });
  });

  return results;
}
