/**
 * Pure normalization steps applied before a prompt body is hashed.
 * Every helper is deterministic so two machines agree on the digest.
 */

export type NewlineMode = "lf" | "crlf" | "keep";

export interface NormalizeOptions {
  newline: NewlineMode;
  trimTrailing: boolean;
  collapseBlank: boolean;
  unicode: boolean;
  lowercase: boolean;
}

export const DEFAULT_OPTIONS: NormalizeOptions = {
  newline: "lf",
  trimTrailing: true,
  collapseBlank: true,
  unicode: true,
  lowercase: false,
};

/** Convert or preserve line endings. */
export function applyNewlines(text: string, mode: NewlineMode): string {
  if (mode === "keep") {
    return text;
  }
  const lf = text.replace(/\r\n?/gu, "\n");
  return mode === "lf" ? lf : lf.replace(/\n/gu, "\r\n");
}

/** Drop spaces and tabs at the end of every line. */
export function trimTrailingSpace(text: string): string {
  return text
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/u, ""))
    .join("\n");
}

/** Collapse runs of three or more newlines into a single blank line. */
export function collapseBlankRuns(text: string): string {
  return text.replace(/\n{3,}/gu, "\n\n");
}

/** Merge compatibility variants such as full-width punctuation. */
export function foldUnicode(text: string): string {
  return text.normalize("NFKC");
}

/** Run the full pipeline and guarantee a single trailing newline. */
export function normalize(
  text: string,
  options: NormalizeOptions = DEFAULT_OPTIONS,
): string {
  let out = text;
  if (options.unicode) {
    out = foldUnicode(out);
  }
  if (options.trimTrailing) {
    out = trimTrailingSpace(out);
  }
  if (options.collapseBlank) {
    out = collapseBlankRuns(out);
  }
  out = applyNewlines(out, options.newline);
  if (options.lowercase) {
    out = out.toLowerCase();
  }
  return out.replace(/\n+$/u, "\n");
}

/** Human readable summary used in JSONL records and logs. */
export function describeOptions(options: NormalizeOptions): string {
  const parts: string[] = [options.newline];
  if (options.trimTrailing) parts.push("trim");
  if (options.collapseBlank) parts.push("collapse");
  if (options.unicode) parts.push("nfkc");
  if (options.lowercase) parts.push("lower");
  return parts.join("+");
}
