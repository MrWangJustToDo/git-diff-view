import type { DiffFile } from "@git-diff-view/core";

export const hasVisibleSplitHunk = (diffFile: DiffFile, index: number) => {
  const hunk = diffFile.getSplitHunkLine(index);
  if (!hunk) return false;

  const info = hunk.splitInfo;
  return info ? info.startHiddenIndex < info.endHiddenIndex : diffFile._getIsPureDiffRender();
};

export const hasVisibleUnifiedHunk = (diffFile: DiffFile, index: number) => {
  const hunk = diffFile.getUnifiedHunkLine(index);
  if (!hunk) return false;

  const info = hunk.unifiedInfo;
  return info ? info.startHiddenIndex < info.endHiddenIndex : diffFile._getIsPureDiffRender();
};
