import { DiffFile } from "@git-diff-view/core";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const lines = Array.from({ length: 60 }, (_, i) => `line${i + 1}`);

const oldContent = lines.join("\n") + "\n";

const newContent = lines.map((l) => (l === "line30" ? "LINE30" : l)).join("\n") + "\n";

// `git diff -U0` omits the length of a one line range: `@@ -30 +30 @@`
const diff = ["--- a/f.txt", "+++ b/f.txt", "@@ -30 +30 @@", "-line30", "+LINE30", ""].join("\n");

const build = () => {
  const file = new DiffFile("f.txt", oldContent, "f.txt", newContent, [diff], "txt", "txt");
  file.initTheme("light");
  file.init();
  file.buildSplitDiffLines();
  file.buildUnifiedDiffLines();
  return file;
};

describe("hunk header without a length", () => {
  it("shows a real number in the split hunk header after expanding up", () => {
    const file = build();
    file.onSplitHunkExpand("up", 29);
    const text = file.getSplitHunkLine(0).splitInfo.plainText;
    assert.equal(text, "@@ -1,30 +1,30");
  });

  it("shows a real number in the unified hunk header after expanding up", () => {
    const file = build();
    file.onUnifiedHunkExpand("up", 29);
    const text = file.getUnifiedHunkLine(0).unifiedInfo.plainText;
    assert.equal(text, "@@ -1,30 +1,30");
  });
});
