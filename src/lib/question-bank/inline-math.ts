export type InlineSegment =
  | { type: "text"; value: string }
  | { type: "math"; value: string; display: boolean };

/**
 * Splits a string containing $...$ (inline) or $$...$$ (display) LaTeX expressions
 * into ordered text and math segments while preserving escaped \$.
 */
export function parseInlineMath(input: string): InlineSegment[] {
  if (!input.includes("$")) {
    return input ? [{ type: "text", value: input }] : [];
  }

  const segments: InlineSegment[] = [];
  const pattern = /(?:\\\$)|(\$\$[\s\S]+?\$\$)|(\$[^$\n]+?\$)/g;
  let lastIndex = 0;

  for (const match of input.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      segments.push({ type: "text", value: input.slice(lastIndex, index) });
    }

    if (match[0] === "\\$") {
      segments.push({ type: "text", value: "$" });
    } else if (match[1]) {
      const latex = match[1].slice(2, -2).trim();
      if (latex) {
        segments.push({ type: "math", value: latex, display: true });
      }
    } else if (match[2]) {
      const latex = match[2].slice(1, -1).trim();
      if (latex) {
        segments.push({ type: "math", value: latex, display: false });
      }
    }

    lastIndex = index + match[0].length;
  }

  if (lastIndex < input.length) {
    segments.push({ type: "text", value: input.slice(lastIndex) });
  }

  return segments;
}
