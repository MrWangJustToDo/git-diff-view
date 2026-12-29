import { DiffFile } from "@git-diff-view/core";
import assert from "node:assert/strict";
import { test } from "node:test";

test("building both views leaves shared hunk indexes untouched and keeps every anchor", () => {
  const changes = [12, 30, 48];
  const oldLines = Array.from({ length: 60 }, (_, i) => `line ${i + 1}`);
  const newLines = oldLines.map((line, i) => (changes.includes(i + 1) ? `${line} changed` : line));
  const hunks = changes.map((n) => `@@ -${n},1 +${n},1 @@\n-${oldLines[n - 1]}\n+${newLines[n - 1]}\n`).join("");
  const file = new DiffFile("file.txt", oldLines.join("\n") + "\n", "file.txt", newLines.join("\n") + "\n", [
    `--- a/file.txt\n+++ b/file.txt\n${hunks}`,
  ]);
  file.initRaw();
  const splitHunkLines = Object.freeze({});
  const unifiedHunkLines = Object.freeze({});
  file._mergeFullBundle({ ...file._getFullBundle(), splitHunkLines, unifiedHunkLines }, false);

  file.buildSplitDiffLines();
  file.buildUnifiedDiffLines();

  const result = file.getBundle();
  assert.deepEqual(splitHunkLines, {});
  assert.deepEqual(unifiedHunkLines, {});
  assert.notEqual(result.splitHunkLines, splitHunkLines);
  assert.notEqual(result.unifiedHunkLines, unifiedHunkLines);
  for (const [index, length] of [
    [result.splitHunkLines, file.splitLineLength],
    [result.unifiedHunkLines, file.unifiedLineLength],
  ]) {
    assert.equal(Object.keys(index).length, changes.length + 1);
    assert.equal(index[length].isLast, true);
    for (const n of changes) assert.ok(Object.values(index).some((hunk) => hunk.text.includes(`-${n},1`)));
  }
});
