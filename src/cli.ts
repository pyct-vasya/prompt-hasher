#!/usr/bin/env node
/**
 * phash - print one JSONL record per markdown prompt file.
 */

import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { extname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

import { DEFAULT_OPTIONS } from "./normalize.ts";
import type { NewlineMode, NormalizeOptions } from "./normalize.ts";
import { buildRecord, encodeRecord } from "./hash.ts";

export const USAGE = `phash [options] <paths...>

Options:
  --out <file>        write JSONL records to a file instead of stdout
  --short <n>         digest prefix length, 6 to 64 (default: 12)
  --newline <mode>    lf | crlf | keep (default: lf)
  --no-trim           keep trailing whitespace on each line
  --no-collapse       keep runs of blank lines
  --no-unicode        skip NFKC folding
  --lowercase         fold to lowercase before hashing
  --help              print this message
`;

export class UsageError extends Error {}

export interface CliOptions {
  paths: string[];
  out: string | null;
  short: number;
  normalize: NormalizeOptions;
}

const NEWLINE_MODES: NewlineMode[] = ["lf", "crlf", "keep"];

function nextValue(argv: string[], index: number, flag: string): string {
  const value = argv[index];
  if (value === undefined || value.startsWith("--")) {
    throw new UsageError(`${flag} needs a value`);
  }
  return value;
}

function parseShort(raw: string): number {
  const size = Number.parseInt(raw, 10);
  if (!Number.isFinite(size) || size < 6 || size > 64) {
    throw new UsageError(`--short expects 6..64, got ${raw}`);
  }
  return size;
}

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    paths: [],
    out: null,
    short: 12,
    normalize: { ...DEFAULT_OPTIONS },
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      throw new UsageError("help requested");
    } else if (arg === "--out") {
      options.out = nextValue(argv, (i += 1), arg);
    } else if (arg === "--short") {
      options.short = parseShort(nextValue(argv, (i += 1), arg));
    } else if (arg === "--newline") {
      const mode = nextValue(argv, (i += 1), arg);
      if (!NEWLINE_MODES.includes(mode as NewlineMode)) {
        throw new UsageError(`unknown newline mode: ${mode}`);
      }
      options.normalize.newline = mode as NewlineMode;
    } else if (arg === "--no-trim") {
      options.normalize.trimTrailing = false;
    } else if (arg === "--no-collapse") {
      options.normalize.collapseBlank = false;
    } else if (arg === "--no-unicode") {
      options.normalize.unicode = false;
    } else if (arg === "--lowercase") {
      options.normalize.lowercase = true;
    } else if (arg.startsWith("-")) {
      throw new UsageError(`unknown flag: ${arg}`);
    } else {
      options.paths.push(arg);
    }
  }
  return options;
}

/** Resolve a file or walk a directory collecting markdown files. */
export function collectMarkdown(root: string): string[] {
  const target = resolve(root);
  const info = statSync(target);
  if (info.isFile()) {
    return extname(target) === ".md" ? [target] : [];
  }
  const found: string[] = [];
  for (const entry of readdirSync(target, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) {
      continue;
    }
    const child = join(target, entry.name);
    if (entry.isDirectory()) {
      found.push(...collectMarkdown(child));
    } else if (entry.isFile() && extname(entry.name) === ".md") {
      found.push(child);
    }
  }
  return found;
}

export function run(argv: string[]): number {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`phash: ${message}\n\n${USAGE}`);
    return 2;
  }
  if (options.paths.length === 0) {
    process.stderr.write(`phash: no input paths\n\n${USAGE}`);
    return 2;
  }
  const files = new Set<string>();
  for (const path of options.paths) {
    try {
      for (const file of collectMarkdown(path)) {
        files.add(file);
      }
    } catch {
      process.stderr.write(`phash: cannot read ${path}\n`);
      return 1;
    }
  }
  if (files.size === 0) {
    process.stderr.write("phash: no markdown files matched\n");
    return 1;
  }
  const cwd = process.cwd();
  const output = [...files]
    .sort()
    .map((file) => {
      const body = readFileSync(file, "utf8");
      const label = relative(cwd, file).split(sep).join("/");
      return encodeRecord(buildRecord(label, body, options.normalize, options.short));
    })
    .join("");
  if (options.out) {
    writeFileSync(options.out, output, "utf8");
  } else {
    process.stdout.write(output);
  }
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = run(process.argv.slice(2));
}
