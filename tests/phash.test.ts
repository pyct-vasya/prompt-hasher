import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { DEFAULT_OPTIONS, normalize } from "../src/normalize.ts";
import { buildRecord, countLines, encodeRecord, shortDigest } from "../src/hash.ts";
import { UsageError, collectMarkdown, parseArgs } from "../src/cli.ts";

test("normalize trims trailing spaces and collapses blank runs", () => {
  const raw = "hello   \n\n\n\nworld\t\n\n";
  assert.equal(normalize(raw), "hello\n\nworld\n");
});

test("crlf mode rewrites line endings", () => {
  const out = normalize("a\nb\n", { ...DEFAULT_OPTIONS, newline: "crlf" });
  assert.equal(out, "a\r\nb\r\n");
});

test("lowercase folding is opt in", () => {
  const plain = normalize("Prompt Body\n");
  const folded = normalize("Prompt Body\n", { ...DEFAULT_OPTIONS, lowercase: true });
  assert.notEqual(plain, folded);
});

test("cosmetic whitespace does not change the digest", () => {
  const a = buildRecord("prompts/a.md", "summarize the log\n");
  const b = buildRecord("prompts/a.md", "summarize the log   \n\n\n");
  assert.equal(a.normalized_sha256, b.normalized_sha256);
  assert.notEqual(a.sha256, b.sha256);
});

test("countLines handles empty and trailing newlines", () => {
  assert.equal(countLines(""), 0);
  assert.equal(countLines("one\n"), 1);
  assert.equal(countLines("one\ntwo"), 2);
});

test("encodeRecord emits a single parseable line", () => {
  const line = encodeRecord(buildRecord("prompts/b.md", "body\n"));
  assert.ok(line.endsWith("\n"));
  assert.equal(line.trimEnd().includes("\n"), false);
  const parsed = JSON.parse(line);
  assert.equal(parsed.path, "prompts/b.md");
  assert.equal(parsed.options.newline, "lf");
});

test("shortDigest clamps to the allowed window", () => {
  const digest = "a".repeat(64);
  assert.equal(shortDigest(digest, 1).length, 6);
  assert.equal(shortDigest(digest, 200).length, 64);
});

test("parseArgs collects paths and flags", () => {
  const options = parseArgs(["prompts", "--short", "10", "--lowercase", "--no-trim"]);
  assert.deepEqual(options.paths, ["prompts"]);
  assert.equal(options.short, 10);
  assert.equal(options.normalize.lowercase, true);
  assert.equal(options.normalize.trimTrailing, false);
});

test("parseArgs rejects unknown flags and bad short values", () => {
  assert.throws(() => parseArgs(["--nope"]), UsageError);
  assert.throws(() => parseArgs(["--short", "2"]), UsageError);
  assert.throws(() => parseArgs(["--newline", "cr"]), UsageError);
});

test("collectMarkdown walks directories and skips dotfiles", () => {
  const root = mkdtempSync(join(tmpdir(), "phash-"));
  mkdirSync(join(root, "nested"));
  mkdirSync(join(root, ".cache"));
  writeFileSync(join(root, "one.md"), "a\n");
  writeFileSync(join(root, "nested", "two.md"), "b\n");
  writeFileSync(join(root, "nested", "notes.txt"), "c\n");
  writeFileSync(join(root, ".cache", "hidden.md"), "d\n");
  const files = collectMarkdown(root).map((file) => file.split("/").pop());
  assert.deepEqual(files.sort(), ["one.md", "two.md"]);
});
