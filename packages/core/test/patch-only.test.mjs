import {
  DiffFile,
  SplitSide,
  processAST,
  resetTransform,
  setTransformForFile,
  setTransformForTemplateContent,
} from "@git-diff-view/core";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

const fromPatch = (body) =>
  DiffFile.createInstance({
    oldFile: { fileName: "file.ts" },
    newFile: { fileName: "file.ts" },
    hunks: [`--- a/file.ts\n+++ b/file.ts\n${body}`],
  });

const build = (file) => {
  file.buildSplitDiffLines();
  file.buildUnifiedDiffLines();
};

test("a compact clone builds sparse patch-only rows at the original line numbers", () => {
  const source = fromPatch("@@ -1000000 +1000000 @@\n-old\n+new\n@@ -2000000 +2000000 @@\n-before\n+after\n");
  source.initRaw();
  const bundle = structuredClone(source._getFullBundle());
  assert.deepEqual(Object.keys(bundle.oldFileLines), ["1000000", "2000000"]);
  assert.deepEqual(Object.keys(bundle.newFileLines), ["1000000", "2000000"]);
  assert.equal(bundle.fileLineLength, 2000001);
  assert.equal(bundle.oldFileResult, undefined);
  assert.equal(bundle.newFileResult, undefined);
  const file = DiffFile.createInstance({}, bundle);
  file.initSyntax();
  build(file);

  assert.equal(file.getExpandEnabled(), false);
  assert.equal(file.getOldSyntaxLine(1000000), undefined);
  assert.equal(file.splitLineLength, 2);
  assert.equal(file.unifiedLineLength, 4);
  assert.equal(file.getSplitLineIndexByLineNumber(2000000, SplitSide.old), 1);
  assert.equal(file.getUnifiedLineIndexByLineNumber(2000000, SplitSide.new), 3);
  assert.ok(file.getSplitHunkLine(1));
  assert.ok(file.getUnifiedHunkLine(2));
});

test("patch-only insertion and deletion retain file line numbers and legacy bundle gaps", () => {
  const file = fromPatch("@@ -0,0 +1 @@\n+added\n@@ -10 +10,0 @@\n-removed\n@@ -20 +20 @@\n-old\n+new\n");
  file.initRaw();
  build(file);
  assert.equal(file.getSplitLeftLine(0).lineNumber, undefined);
  assert.equal(file.getSplitRightLine(0).lineNumber, 1);
  assert.equal(file.getSplitLeftLine(1).lineNumber, 10);
  assert.equal(file.getSplitRightLine(1).lineNumber, undefined);
  assert.equal(file.getUnifiedLine(2).oldLineNumber, 20);
  assert.equal(file.getUnifiedLine(3).newLineNumber, 20);
  const bundle = file.getBundle();
  assert.equal(bundle.oldFilePlaceholderLines[1], true);
  assert.equal(bundle.oldFileLines[1], "\n");
  assert.equal(bundle.oldFilePlaceholderLines[10], undefined);
  assert.equal(bundle.oldFileLines[21], "");
  assert.equal(file.getOldPlainLine(2).value, "\n");
  assert.equal(file.getOldFileContent(), `${"\n".repeat(9)}removed\n${"\n".repeat(9)}old\n`);
  const restored = DiffFile.createInstance({}, JSON.parse(JSON.stringify(bundle)));
  assert.deepEqual(JSON.parse(JSON.stringify(restored.getBundle())), JSON.parse(JSON.stringify(bundle)));
});

test("an opted-in highlighter receives original absolute offsets via synthetic blank lines", () => {
  const callArgs = [];
  const highlighter = {
    name: "test-patch-only",
    type: "class",
    maxLineToIgnoreSyntax: 3001,
    hasRegisteredCurrentLang: () => true,
    getAST(raw, fileName) {
      callArgs.push([raw, fileName]);
      return { type: "root", children: [{ type: "text", value: raw }] };
    },
    processAST,
  };
  const source = fromPatch("@@ -3000 +3000 @@\n-old\n+new\n");
  source.initRaw();
  build(source);
  const file = DiffFile.createInstance({}, structuredClone(source._getFullBundle()));
  file.initSyntax({ registerHighlighter: highlighter });

  assert.deepEqual(callArgs, [
    [`${"\n".repeat(2999)}old\n`, "file.ts"],
    [`${"\n".repeat(2999)}new\n`, "file.ts"],
  ]);
  assert.ok(file.getOldSyntaxLine(3000));
  assert.equal(file.getSplitLeftLine(0).value, "old\n");
});

const shortPatch = "@@ -3 +3 @@\n-old\n+new\n";

test("an initialized patch can still build after merging its own legacy snapshot", () => {
  const file = fromPatch(shortPatch);
  file.initRaw();
  assert.equal(file._oldFileContent, "\n\nold\n");
  assert.equal(file._newFileContent, "\n\nnew\n");
  file.mergeBundle(JSON.parse(JSON.stringify(file.getBundle())));
  build(file);

  assert.equal(file.splitLineLength, 1);
  assert.equal(file.unifiedLineLength, 2);
  assert.equal(file.getOldFileContent(), "\n\nold\n");
  assert.equal(file.getNewFileContent(), "\n\nnew\n");
});

test("the public merge method restores compact bundle gaps before notifying listeners", () => {
  const source = fromPatch(shortPatch);
  source.initRaw();
  build(source);
  const file = DiffFile.createInstance({});
  let notified = false;
  file.subscribe(() => {
    notified = true;
    assert.equal(file.getOldPlainLine(1).value, "\n");
  });
  file.mergeBundle(structuredClone(source._getFullBundle()));
  assert.ok(notified);
  assert.equal(file.getBundle().oldFilePlaceholderLines[1], true);
  assert.equal(file.getBundle().oldFileLines[1], "\n");
  assert.equal(file.getOldFileContent(), "\n\nold\n");
});

test("late transforms do not change the patch's original raw text or plain templates", () => {
  const file = fromPatch(shortPatch);
  file.initRaw();
  build(file);
  const rawInputs = [];
  const highlighter = {
    name: "late-transform-probe",
    type: "class",
    maxLineToIgnoreSyntax: 10,
    hasRegisteredCurrentLang: () => true,
    getAST(raw) {
      rawInputs.push(raw);
      return { type: "root", children: [{ type: "text", value: raw }] };
    },
    processAST,
  };
  const gapTemplate = file.getOldPlainLine(1).template;
  try {
    setTransformForFile((raw) => raw.toUpperCase());
    setTransformForTemplateContent(() => "changed");
    assert.equal(file.getOldPlainLine(1).template, gapTemplate);
    assert.equal(file.getBundle().oldFilePlainLines[1].template, gapTemplate);
    file.initSyntax({ registerHighlighter: highlighter });
    const clone = DiffFile.createInstance({}, structuredClone(file._getFullBundle()));
    assert.equal(clone.getOldFileContent(), "\n\nold\n");
    assert.equal(clone._getFullBundle().oldFileResult.raw, "\n\nold\n");
  } finally {
    resetTransform();
  }
  assert.deepEqual(rawInputs, ["\n\nold\n", "\n\nnew\n"]);
  assert.equal(file.getOldFileContent(), "\n\nold\n");
  assert.equal(file.getOldPlainLine(3).value, "old\n");
});

test("the development build validates sparse syntax against the original rows", () => {
  const require = createRequire(import.meta.url);
  const { DiffFile: DevDiffFile } = require("../dist/cjs/index.development.js");
  const file = new DevDiffFile("file.ts", "", "file.ts", "", [`--- a/file.ts\n+++ b/file.ts\n${shortPatch}`]);
  file.initRaw();
  const warnings = [];
  const warn = console.warn;
  try {
    console.warn = (message) => warnings.push(message);
    file.initSyntax();
  } finally {
    console.warn = warn;
  }
  assert.ok(file.getOldSyntaxLine(3));
  assert.deepEqual(
    warnings.filter((message) => message.includes("Content mismatch")),
    []
  );
});
