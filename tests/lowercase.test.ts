import test from "node:test";
import assert from "node:assert/strict";

import { DEFAULT_OPTIONS } from "../src/normalize.ts";
import { buildRecord } from "../src/hash.ts";

test("lowercase folding changes only the normalized digest", () => {
  const body = "Summarize The Log\n";
  const plain = buildRecord("prompts/s.md", body);
  const folded = buildRecord("prompts/s.md", body, { ...DEFAULT_OPTIONS, lowercase: true });
  assert.equal(plain.sha256, folded.sha256);
  assert.notEqual(plain.normalized_sha256, folded.normalized_sha256);
});
