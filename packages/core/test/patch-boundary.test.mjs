import { DiffFile, File, resetTransform, setTransformForTemplateContent } from "@git-diff-view/core";
import assert from "node:assert/strict";
import { test } from "node:test";

const oldText = "before\ncontext\nold\n";
const newText = "before\ncontext\nnew\n";
const patch = "--- a/input.ts\n+++ b/input.ts\n@@ -3,1 +3,1 @@\n-old\n+new\n";

const create = (oldContent, newContent) => new DiffFile("input.ts", oldContent, "input.ts", newContent, [patch]);

test("full text and single-sided text never enter the sparse patch path", () => {
  const calls = [];
  const doSyntax = File.prototype.doSyntax;
  try {
    File.prototype.doSyntax = function (options) {
      calls.push(Object.keys(options));
      return doSyntax.call(this, options);
    };
    for (const [oldContent, newContent] of [
      [oldText, newText],
      [oldText, ""],
      ["", newText],
    ]) {
      const file = create(oldContent, newContent);
      file.initRaw();
      file.initSyntax();
      file.buildSplitDiffLines();
      file.buildUnifiedDiffLines();
      assert.equal(file.getExpandEnabled(), true);
      assert.equal(file.getOldFileContent(), oldText);
      assert.equal(file.getNewFileContent(), newText);
      assert.equal(file._getFullBundle().patchFiles, undefined);
      assert.ok(file.getOldSyntaxLine(3));
      assert.ok(file.getSplitHunkLine(2));
      file.onAllExpand("split");
      assert.equal(file.getSplitLeftLine(0).isHidden, false);
      file.onAllCollapse("split");
      assert.equal(file.getSplitLeftLine(0).isHidden, true);
      for (const key of ["_oldFileContent", "_newFileContent"]) {
        const property = Object.getOwnPropertyDescriptor(file, key);
        assert.equal(property.writable, true);
        assert.equal(property.enumerable, true);
      }
    }
  } finally {
    File.prototype.doSyntax = doSyntax;
  }
  assert.deepEqual(
    calls,
    Array.from({ length: 6 }, () => ["registerHighlighter", "theme"])
  );
});

test("dense full bundles preserve the original public bundle and notification behavior", () => {
  const source = create(oldText, newText);
  source.initRaw();
  const getBundle = source.getBundle;
  let exported = false;
  source.getBundle = () => {
    exported = true;
    return getBundle();
  };
  const bundle = source._getFullBundle();
  assert.ok(exported);

  const target = DiffFile.createInstance({});
  const contentAtNotification = [];
  target.subscribe(() => contentAtNotification.push(target.getOldFileContent()));
  target._mergeFullBundle(bundle);
  assert.deepEqual(contentAtNotification, [undefined]);
  assert.equal(target.getOldFileContent(), oldText);

  const missingSide = new DiffFile("input.ts", oldText, "input.ts", "", []);
  missingSide.initRaw();
  target._mergeFullBundle(missingSide._getFullBundle(), false);
  assert.equal(target._getFullBundle().newFileResult, null);
  assert.equal(contentAtNotification.length, 1);
});

test("merging a dense fallback never overwrites its templates with a sparse receiver's templates", () => {
  for (const full of [false, true]) {
    const sparse = create("", "");
    sparse.initRaw();
    assert.ok(sparse._getFullBundle().patchFiles);

    const dense = create("", "");
    try {
      setTransformForTemplateContent(() => "incoming-template");
      dense.initRaw();
    } finally {
      resetTransform();
    }
    assert.equal(dense._getFullBundle().patchFiles, undefined);
    if (full) sparse._mergeFullBundle(dense._getFullBundle());
    else sparse.mergeBundle(JSON.parse(JSON.stringify(dense.getBundle())));

    assert.equal(sparse._getFullBundle().patchFiles, undefined);
    assert.equal(sparse.getOldPlainLine(1).template, "incoming-template");
    assert.equal(sparse.getOldPlainLine(3).template, "incoming-template");
    assert.equal(sparse.getBundle().oldFilePlainLines[3].template, "incoming-template");
  }
});
