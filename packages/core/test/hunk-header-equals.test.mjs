import { DiffHunk, DiffHunkExpansionType, DiffHunkHeader } from "@git-diff-view/core";
import assert from "node:assert/strict";
import { test } from "node:test";

test("DiffHunkHeader.equals compares all four header fields including newLineCount", () => {
  const base = new DiffHunkHeader(1, 3, 1, 5);

  assert.equal(base.equals(new DiffHunkHeader(1, 3, 1, 5)), true);
  assert.equal(base.equals(new DiffHunkHeader(2, 3, 1, 5)), false);
  assert.equal(base.equals(new DiffHunkHeader(1, 4, 1, 5)), false);
  assert.equal(base.equals(new DiffHunkHeader(1, 3, 2, 5)), false);
  assert.equal(base.equals(new DiffHunkHeader(1, 3, 1, 6)), false);
});

test("DiffHunk.equals returns false when only header.newLineCount differs", () => {
  const makeHunk = (newLineCount) =>
    new DiffHunk(new DiffHunkHeader(1, 3, 1, newLineCount), [], 0, 0, DiffHunkExpansionType.None);

  assert.equal(makeHunk(5).equals(makeHunk(5)), true);
  assert.equal(makeHunk(5).equals(makeHunk(6)), false);
});
