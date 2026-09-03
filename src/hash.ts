import { createHash } from "node:crypto";
import { sep } from "node:path";

import { DEFAULT_OPTIONS, normalize } from "./normalize.ts";
import type { NormalizeOptions } from "./normalize.ts";

export interface HashRecord {
  path: string;
  bytes: number;
  lines: number;
  sha256: string;
  short: string;
  normalized_sha256: string;
  options: NormalizeOptions;
}

export const SHORT_MIN = 6;
export const SHORT_MAX = 64;

export function sha256Hex(input: string | Uint8Array): string {
  return createHash("sha256").update(input).digest("hex");
}

export function shortDigest(hex: string, length = 12): string {
  const size = Math.min(Math.max(Math.trunc(length), SHORT_MIN), SHORT_MAX);
  return hex.slice(0, size);
}

export function countLines(text: string): number {
  if (text.length === 0) {
    return 0;
  }
  const parts = text.split("\n");
  return text.endsWith("\n") ? parts.length - 1 : parts.length;
}

function portablePath(path: string): string {
  return path.split(sep).join("/");
}

/** Build one record describing a prompt file. */
export function buildRecord(
  relativePath: string,
  body: string,
  options: NormalizeOptions = DEFAULT_OPTIONS,
  shortLength = 12,
): HashRecord {
  const normalized = normalize(body, options);
  const normalizedDigest = sha256Hex(normalized);
  return {
    path: portablePath(relativePath),
    bytes: Buffer.byteLength(body, "utf8"),
    lines: countLines(body),
    sha256: sha256Hex(body),
    short: shortDigest(normalizedDigest, shortLength),
    normalized_sha256: normalizedDigest,
    options,
  };
}

/** Encode a record as a single JSONL line. */
export function encodeRecord(record: HashRecord): string {
  return `${JSON.stringify(record)}\n`;
}
