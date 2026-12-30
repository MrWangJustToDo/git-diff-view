/* eslint-disable max-lines */
import { SplitSide } from "./diff-file-utils";
import { getFile, File } from "./file";
import { DiffLine, DiffLineType, parseInstance, getDiffRange, getLang } from "./parse";
import { PatchFile, composePatchFiles, installPatchContent, shouldHighlightPatch, skipPatchGap } from "./patch-file";

import type { IRawDiff } from "./parse";
import type { PatchFileInfo, PatchFiles } from "./patch-file";
import type { DiffHighlighter, DiffHighlighterLang } from "@git-diff-view/lowlight";

export let composeLen = 40;

export const getCurrentComposeLength = () => composeLen;

export const changeDefaultComposeLength = (compose: number) => {
  composeLen = compose;
};

export const resetDefaultComposeLength = () => {
  composeLen = 40;
};

const idSet = new Set<string>();

export interface SplitLineItem {
  lineNumber?: number;
  value?: string;
  diff?: DiffLineItem;
  isHidden?: boolean;
  _isHidden?: boolean;
}

export interface UnifiedLineItem {
  oldLineNumber?: number;
  newLineNumber?: number;
  value?: string;
  diff?: DiffLineItem;
  isHidden?: boolean;
  _isHidden?: boolean;
}

type HunkInfo = {
  oldStartIndex: number;
  newStartIndex: number;
  oldLength: number;
  newLength: number;
  _oldStartIndex: number;
  _newStartIndex: number;
  _oldLength: number;
  _newLength: number;
};

type HunkLineInfo = {
  startHiddenIndex: number;
  endHiddenIndex: number;
  plainText: string;
  _startHiddenIndex: number;
  _endHiddenIndex: number;
  _plainText: string;
};

type DiffFileHighlighter = Omit<DiffHighlighter, "getHighlighterEngine">;

interface PatchBundleState {
  patchFiles?: { old: PatchFileInfo; new: PatchFileInfo };
}

interface FullBundleState extends PatchBundleState {
  oldFileResult?: File | null;
  newFileResult?: File | null;
  diffLines?: DiffLineItem[];
  diffListResults?: IRawDiff[];
}

export interface DiffLineItem extends DiffLine {
  index: number;
  prevHunkLine?: DiffHunkItem;
}

export interface DiffHunkItem extends DiffLineItem {
  isFirst: boolean;
  isLast: boolean;
  hunkInfo: HunkInfo;
  splitInfo?: HunkLineInfo & HunkInfo;
  unifiedInfo?: HunkLineInfo & HunkInfo;
}

/**
 * Build a `lineNumber -> index` lookup so the `getXxxLineByLineNumber` helpers
 * stay O(1) instead of scanning the whole line array on every call. The first
 * occurrence wins, mirroring `Array.prototype.findIndex`.
 */
const buildLineNumberIndex = <T>(lines: T[], getLineNumber: (line: T) => number | undefined) => {
  const map = new Map<number, number>();

  for (let i = 0; i < lines.length; i++) {
    const lineNumber = getLineNumber(lines[i]);

    if (lineNumber !== undefined && !map.has(lineNumber)) {
      map.set(lineNumber, i);
    }
  }

  return map;
};

export class DiffFile {
  #oldFileResult?: File | null;

  #newFileResult?: File | null;

  #diffListResults?: IRawDiff[];

  #diffLines?: DiffLineItem[];

  #oldFileDiffLines?: Record<string, DiffLineItem>;

  #newFileDiffLines?: Record<string, DiffLineItem>;

  #oldFileLines?: File["rawFile"];

  #newFileLines?: File["rawFile"];

  #oldFilePlainLines?: File["plainFile"];

  #newFilePlainLines?: File["plainFile"];

  #oldFileSyntaxLines?: File["syntaxFile"];

  #newFileSyntaxLines?: File["syntaxFile"];

  #oldFilePlaceholderLines?: Record<string, boolean>;

  #newFilePlaceholderLines?: Record<string, boolean>;

  #patchFiles?: PatchFiles;

  #splitLeftLines: SplitLineItem[] = [];

  #splitRightLines: SplitLineItem[] = [];

  // Lazily-built `lineNumber -> index` lookups so the multi-select range scan
  // stays O(selected) instead of O(selected * totalLines). They are dropped
  // whenever the line arrays are (re)built or replaced.
  #splitLineNumberIndex?: { old: Map<number, number>; new: Map<number, number> };

  #unifiedLineNumberIndex?: { old: Map<number, number>; new: Map<number, number> };

  #splitHunksLines?: Record<string, DiffHunkItem>;

  #unifiedLines: UnifiedLineItem[] = [];

  #unifiedHunksLines?: Record<string, DiffHunkItem>;

  // A `Set` keeps subscribe / unsubscribe O(1); the previous array + `filter`
  // made tearing down N per-row subscribers O(N^2).
  #listeners = new Set<(() => void) & { isSyncExternal?: boolean }>();

  #hasInitRaw: boolean = false;

  #hasInitSyntax: boolean = false;

  #hasBuildSplit: boolean = false;

  #hasBuildUnified: boolean = false;

  #updateCount: number = 0;

  // Bumped whenever the rendered line content may have changed: line content /
  // templates are (re)built (`#composeDiff`) or the line arrays are replaced by a
  // bundle merge. Unlike `#updateCount` it does NOT change on expand / collapse,
  // so row components can memoize on it and skip work when only visibility changed.
  #contentVersion: number = 0;

  #composeByDiff: boolean = false;

  #composeByRange: boolean = false;

  #composeByMerge: boolean = false;

  #composeByFullMerge: boolean = false;

  #highlighterName?: string;

  #highlighterType?: string;

  #isCloned: boolean = false;

  #theme: "light" | "dark" = "light";

  #hasExpandSplitAll = { state: false };

  #hasExpandUnifiedAll = { state: false };

  _version_ = __VERSION__;

  _oldFileName: string = "";

  _oldFileContent: string = "";

  _oldFileLang: DiffHighlighterLang | string = "";

  _newFileName: string = "";

  _newFileContent: string = "";

  _newFileLang: DiffHighlighterLang | string = "";

  _diffList: string[] = [];

  diffLineLength: number = 0;

  splitLineLength: number = 0;

  unifiedLineLength: number = 0;

  fileLineLength: number = 0;

  additionLength: number = 0;

  deletionLength: number = 0;

  hasSomeLineCollapsed: boolean = false;

  #id: string = "";

  #clonedInstance = new Map<DiffFile, () => void>();

  static createInstance(
    data: {
      oldFile?: { fileName?: string | null; fileLang?: DiffHighlighterLang | null; content?: string | null };
      newFile?: { fileName?: string | null; fileLang?: DiffHighlighterLang | null; content?: string | null };
      hunks?: string[];
    },
    bundle?: ReturnType<DiffFile["getBundle"] | DiffFile["_getFullBundle"]>
  ): DiffFile;
  static createInstance(
    data: {
      oldFile?: { fileName?: string | null; fileLang?: string | null; content?: string | null };
      newFile?: { fileName?: string | null; fileLang?: string | null; content?: string | null };
      hunks?: string[];
    },
    bundle?: ReturnType<DiffFile["getBundle"] | DiffFile["_getFullBundle"]>
  ): DiffFile;
  static createInstance(
    data: {
      oldFile?: { fileName?: string | null; fileLang?: DiffHighlighterLang | string | null; content?: string | null };
      newFile?: { fileName?: string | null; fileLang?: DiffHighlighterLang | string | null; content?: string | null };
      hunks?: string[];
    },
    bundle?: ReturnType<DiffFile["getBundle"] | DiffFile["_getFullBundle"]>
  ) {
    const instance = new DiffFile(
      data?.oldFile?.fileName || "",
      data?.oldFile?.content || "",
      data?.newFile?.fileName || "",
      data?.newFile?.content || "",
      data?.hunks || [],
      data?.oldFile?.fileLang || "",
      data?.newFile?.fileLang || ""
    );
    if (bundle) {
      if (bundle.isFullMerge) {
        instance._mergeFullBundle(bundle as ReturnType<DiffFile["_getFullBundle"]>);
      } else {
        instance.mergeBundle(bundle);
      }
    }

    return instance;
  }

  constructor(
    _oldFileName: string,
    _oldFileContent: string,
    _newFileName: string,
    _newFileContent: string,
    _diffList: string[],
    _oldFileLang?: DiffHighlighterLang,
    _newFileLang?: DiffHighlighterLang,
    uuid?: string
  );
  constructor(
    _oldFileName: string,
    _oldFileContent: string,
    _newFileName: string,
    _newFileContent: string,
    _diffList: string[],
    _oldFileLang?: string,
    _newFileLang?: string,
    uuid?: string
  );
  constructor(
    _oldFileName: string,
    _oldFileContent: string,
    _newFileName: string,
    _newFileContent: string,
    _diffList: string[],
    _oldFileLang?: DiffHighlighterLang | string,
    _newFileLang?: DiffHighlighterLang | string,
    readonly uuid?: string
  ) {
    Object.defineProperty(this, "__v_skip", { value: true });

    const diffList = Array.from(new Set(_diffList));

    this._oldFileName = _oldFileName;

    this._newFileName = _newFileName;

    this._diffList = diffList;

    this._oldFileLang = getLang(_oldFileLang || _oldFileName || _newFileLang || _newFileName) || "txt";

    this._newFileLang = getLang(_newFileLang || _newFileName || _oldFileLang || _oldFileName) || "txt";

    this._oldFileContent = _oldFileContent;

    this._newFileContent = _newFileContent;

    this.initId();
  }

  #doDiff() {
    if (!this._diffList) return;

    this.#diffListResults = this._diffList.map((s) => parseInstance.parse(s));
  }

  #doFile() {
    if (!this._oldFileContent && !this._newFileContent) return;

    if (this._oldFileContent) {
      this.#oldFileResult = getFile(
        this._oldFileContent,
        this._oldFileLang,
        this.#theme,
        this._oldFileName,
        this.uuid ? this.uuid + "-old" : undefined
      );
    }

    if (this._newFileContent) {
      this.#newFileResult = getFile(
        this._newFileContent,
        this._newFileLang,
        this.#theme,
        this._newFileName,
        this.uuid ? this.uuid + "-new" : undefined
      );
    }
  }

  #composeRaw() {
    this.#oldFileResult?.doRaw();

    this.#oldFileLines = this.#oldFileResult?.rawFile;

    this.#oldFilePlainLines = this.#oldFileResult?.plainFile;

    this.#newFileResult?.doRaw();

    this.#newFileLines = this.#newFileResult?.rawFile;

    this.#newFilePlainLines = this.#newFileResult?.plainFile;

    this.fileLineLength = Math.max(
      this.fileLineLength,
      this.#oldFileResult?.maxLineNumber || 0,
      this.#newFileResult?.maxLineNumber || 0
    );
  }

  #composeSparsePatch() {
    const patchFiles = composePatchFiles(
      this.diffLineLength,
      { lines: this.#oldFileDiffLines, fileName: this._oldFileName, lang: this._oldFileLang },
      { lines: this.#newFileDiffLines, fileName: this._newFileName, lang: this._newFileLang }
    );
    if (patchFiles === undefined) return false;
    if (patchFiles === null) {
      if (__DEV__) {
        console.warn(
          "[@git-diff-view/core] The composed `oldFileContent` and `newFileContent` are identical. This might indicate an invalid `diff` string."
        );
      }
      return true;
    }

    const { old, new: next } = patchFiles;
    this.#patchFiles = patchFiles;
    this.#oldFileLines = old.rawLines;
    this.#newFileLines = next.rawLines;
    this.#oldFilePlainLines = old.plainLines;
    this.#newFilePlainLines = next.plainLines;
    this.#composeByDiff = true;
    this.fileLineLength = old.length;
    installPatchContent(this, "_oldFileContent", () => this.getOldFileContent() ?? "");
    installPatchContent(this, "_newFileContent", () => this.getNewFileContent() ?? "");
    return true;
  }

  #composeFile() {
    if (this._oldFileContent && this._newFileContent) return;

    const oldFilePlaceholderLines: Record<string, boolean> = {};

    const newFilePlaceholderLines: Record<string, boolean> = {};

    // all of the file content not exist, try to use diff result to compose
    if (!this._oldFileContent && !this._newFileContent) {
      if (this.#composeSparsePatch()) return;
      let newLineNumber = 1;
      let oldLineNumber = 1;
      let oldFileContent = "";
      let newFileContent = "";
      let hasSymbolChanged = false;
      while (oldLineNumber <= this.diffLineLength || newLineNumber <= this.diffLineLength) {
        const oldIndex = oldLineNumber++;
        const newIndex = newLineNumber++;
        const oldDiffLine = this.#getOldDiffLine(oldIndex);
        const newDiffLine = this.#getNewDiffLine(newIndex);
        if (oldDiffLine) {
          oldFileContent += oldDiffLine.text;
        } else {
          // empty line for placeholder
          oldFileContent += "\n";
          oldFilePlaceholderLines[oldIndex] = true;
        }
        if (newDiffLine) {
          newFileContent += newDiffLine.text;
        } else {
          // empty line for placeholder
          newFileContent += "\n";
          newFilePlaceholderLines[newIndex] = true;
        }
        if (!hasSymbolChanged && oldDiffLine && newDiffLine) {
          hasSymbolChanged = hasSymbolChanged || oldDiffLine.noTrailingNewLine !== newDiffLine.noTrailingNewLine;
        }
      }
      if (!hasSymbolChanged && oldFileContent === newFileContent) {
        if (__DEV__) {
          console.warn(
            "[@git-diff-view/core] The composed `oldFileContent` and `newFileContent` are identical. This might indicate an invalid `diff` string."
          );
        }
        return;
      }
      this._oldFileContent = oldFileContent;
      this._newFileContent = newFileContent;
      this.#oldFileResult = getFile(
        this._oldFileContent,
        this._oldFileLang,
        this.#theme,
        this._oldFileName,
        this.uuid ? this.uuid + "-old" : undefined
      );
      this.#newFileResult = getFile(
        this._newFileContent,
        this._newFileLang,
        this.#theme,
        this._newFileName,
        this.uuid ? this.uuid + "-new" : undefined
      );
      this.#oldFilePlaceholderLines = oldFilePlaceholderLines;
      this.#newFilePlaceholderLines = newFilePlaceholderLines;
      // all of the file just compose by diff, so we can not do the expand action
      this.#composeByDiff = true;
    } else if (this.#oldFileResult) {
      let newLineNumber = 1;
      let oldLineNumber = 1;
      let newFileContent = "";
      let hasSymbolChanged = false;
      while (oldLineNumber <= this.#oldFileResult.maxLineNumber) {
        const newDiffLine = this.#getNewDiffLine(newLineNumber++);
        const oldDiffLine = this.#getOldDiffLine(oldLineNumber);
        if (newDiffLine) {
          newFileContent += newDiffLine.text;
          oldLineNumber = newDiffLine.oldLineNumber ? newDiffLine.oldLineNumber + 1 : oldLineNumber;
        } else {
          if (!oldDiffLine) {
            newFileContent += this.#getOldRawLine(oldLineNumber);
          }
          oldLineNumber++;
        }
        if (!hasSymbolChanged && newDiffLine && oldDiffLine) {
          hasSymbolChanged = hasSymbolChanged || newDiffLine.noTrailingNewLine !== oldDiffLine.noTrailingNewLine;
        }
      }
      if (!hasSymbolChanged && newFileContent === this._oldFileContent) return;
      this._newFileContent = newFileContent;
      this.#newFileResult = getFile(
        this._newFileContent,
        this._newFileLang,
        this.#theme,
        this._newFileName,
        this.uuid ? this.uuid + "-new" : undefined
      );
    } else if (this.#newFileResult) {
      let oldLineNumber = 1;
      let newLineNumber = 1;
      let oldFileContent = "";
      let hasSymbolChanged = false;
      while (newLineNumber <= this.#newFileResult.maxLineNumber) {
        const oldDiffLine = this.#getOldDiffLine(oldLineNumber++);
        const newDiffLine = this.#getNewDiffLine(newLineNumber);
        if (oldDiffLine) {
          oldFileContent += oldDiffLine.text;
          newLineNumber = oldDiffLine.newLineNumber ? oldDiffLine.newLineNumber + 1 : newLineNumber;
        } else {
          if (!newDiffLine) {
            oldFileContent += this.#getNewRawLine(newLineNumber);
          }
          newLineNumber++;
        }
        if (!hasSymbolChanged && newDiffLine && oldDiffLine) {
          hasSymbolChanged = hasSymbolChanged || newDiffLine.noTrailingNewLine !== oldDiffLine.noTrailingNewLine;
        }
      }
      if (!hasSymbolChanged && oldFileContent === this._newFileContent) return;
      this._oldFileContent = oldFileContent;
      this.#oldFileResult = getFile(
        this._oldFileContent,
        this._oldFileLang,
        this.#theme,
        this._oldFileName,
        this.uuid ? this.uuid + "-old" : undefined
      );
    }

    this.#composeRaw();

    if (__DEV__) {
      this.#checkFile();
    }
  }

  // check the fileContent is match the diff result or not
  #checkFile() {
    for (const line in this.#oldFileDiffLines || {}) {
      const diffLine = this.#oldFileDiffLines?.[line];
      const fileLine = this.#oldFilePlainLines?.[line];
      if (
        (this.#oldFilePlaceholderLines ? !this.#oldFilePlaceholderLines[line] : true) &&
        diffLine?.text !== fileLine?.value
      ) {
        console.warn(
          `[@git-diff-view/core] Mismatch detected between \`oldFileContent\` and \`diff\` at line ${line}. Please verify that \`oldFileContent\` is correct.`
        );
        break;
      }
    }
    for (const line in this.#newFileDiffLines || {}) {
      const diffLine = this.#newFileDiffLines?.[line];
      const fileLine = this.#newFilePlainLines?.[line];
      if (
        (this.#newFilePlaceholderLines ? !this.#newFilePlaceholderLines[line] : true) &&
        diffLine?.text !== fileLine?.value
      ) {
        console.warn(
          `[@git-diff-view/core] Mismatch detected between \`newFileContent\` and \`diff\` at line ${line}. Please verify that \`newFileContent\` is correct.`
        );
        break;
      }
    }
  }

  #composeDiff() {
    if (!this.#diffListResults?.length) return;

    this.#contentVersion++;

    const getAdditionRaw = (lineNumber: number) => {
      return this.#getNewRawLine(lineNumber);
    };

    const getDeletionRaw = (lineNumber: number) => {
      return this.#getOldRawLine(lineNumber);
    };

    const getAdditionSyntax = (lineNumber: number) => {
      return this.#getNewSyntaxLine(lineNumber);
    };

    const getDeletionSyntax = (lineNumber: number) => {
      return this.#getOldSyntaxLine(lineNumber);
    };

    this.#diffLines = [];

    this.additionLength = 0;

    this.deletionLength = 0;

    const tmp: DiffLine[] = [];

    this.#diffListResults.forEach((item) => {
      const hunks = item.hunks;
      hunks.forEach((hunk) => {
        let additions: DiffLine[] = [];
        let deletions: DiffLine[] = [];
        hunk.lines.forEach((line) => {
          if (line.type === DiffLineType.Add) {
            additions.push(line);
            this.additionLength++;
          } else if (line.type === DiffLineType.Delete) {
            deletions.push(line);
            this.deletionLength++;
          } else {
            getDiffRange(additions, deletions, {
              diffFile: this,
              getAdditionRaw,
              getDeletionRaw,
              getAdditionSyntax,
              getDeletionSyntax,
            });
            additions = [];
            deletions = [];
          }
          tmp.push(line);
        });
        getDiffRange(additions, deletions, {
          diffFile: this,
          getAdditionRaw,
          getDeletionRaw,
          getAdditionSyntax,
          getDeletionSyntax,
        });
      });
    });

    let prevHunkLine: DiffHunkItem | null = null;

    this.#diffLines = tmp.map<DiffLineItem>((i, index) => {
      const typedI = i as DiffHunkItem;

      typedI.index = index;

      typedI.isFirst = index === 0;

      if (typedI.type === DiffLineType.Hunk) {
        const numInfo = typedI.text.split("@@")?.[1].split(" ").filter(Boolean);
        const oldNumInfo = numInfo?.[0] || "";
        const newNumInfo = numInfo?.[1] || "";
        // a hunk header may omit the length, in which case it is 1 (`@@ -5 +5 @@`)
        const [oldNumStartIndex, oldNumLength = "1"] = oldNumInfo.split(",");
        const [newNumStartIndex, newNumLength = "1"] = newNumInfo.split(",");
        typedI.hunkInfo = {
          oldStartIndex: -Number(oldNumStartIndex),
          oldLength: Number(oldNumLength),
          newStartIndex: +Number(newNumStartIndex),
          newLength: Number(newNumLength),

          _oldStartIndex: -Number(oldNumStartIndex),
          _oldLength: Number(oldNumLength),
          _newStartIndex: +Number(newNumStartIndex),
          _newLength: Number(newNumLength),
        };

        if (
          __DEV__ &&
          typedI.isFirst &&
          typedI.hunkInfo.oldStartIndex &&
          typedI.hunkInfo.newStartIndex &&
          typedI.hunkInfo.oldStartIndex !== typedI.hunkInfo.newStartIndex
        ) {
          console.warn("[@git-diff-view/core] The first hunk should start with the same line number.");
        }

        prevHunkLine = typedI;
      } else if (prevHunkLine) {
        // The first line of a hunk body anchors the hunk to the rows in front of it, whatever its type.
        // It used to be attached to context lines only, but with `git diff -U0` a hunk starts straight
        // with an addition or a deletion, so no line ever claimed the hunk and the rows above it could
        // never be expanded (issue #77).
        (i as DiffLineItem).prevHunkLine = prevHunkLine;
        prevHunkLine = null;
      }
      return typedI;
    });

    this.#oldFileDiffLines = {};

    this.#newFileDiffLines = {};

    let maxOldLineNumber = -1;

    let maxNewLineNumber = -1;

    this.#diffLines.forEach((item) => {
      if (item.oldLineNumber) {
        this.diffLineLength = Math.max(this.diffLineLength, item.oldLineNumber);

        this.#oldFileDiffLines![item.oldLineNumber] = item;

        if (__DEV__) {
          if (item.oldLineNumber <= maxOldLineNumber) {
            console.warn(
              "[@git-diff-view/core] Line numbers in `diff` must be in ascending order. This might indicate an invalid `diff` string."
            );
          }

          maxOldLineNumber = Math.max(maxOldLineNumber, item.oldLineNumber);
        }
      }

      if (item.newLineNumber) {
        this.diffLineLength = Math.max(this.diffLineLength, item.newLineNumber);

        this.#newFileDiffLines![item.newLineNumber] = item;

        if (__DEV__) {
          if (item.newLineNumber <= maxNewLineNumber) {
            console.warn(
              "[@git-diff-view/core] Line numbers in `diff` must be in ascending order. This might indicate an invalid `diff` string."
            );
          }

          maxNewLineNumber = Math.max(maxNewLineNumber, item.newLineNumber);
        }
      }
    });
  }

  #syncSyntax() {
    this.#highlighterName =
      this.#oldFileResult?.highlighterName || this.#newFileResult?.highlighterName || this.#highlighterName;

    this.#highlighterType =
      this.#oldFileResult?.highlighterType || this.#newFileResult?.highlighterType || this.#highlighterType;

    if (this.#oldFileResult?.highlighterName) {
      this.#oldFileSyntaxLines = this.#oldFileResult.syntaxFile;
    }

    if (this.#newFileResult?.highlighterName) {
      this.#newFileSyntaxLines = this.#newFileResult.syntaxFile;
    }
  }

  #composeSyntax({ registerHighlighter }: { registerHighlighter?: DiffFileHighlighter }) {
    if (this.#patchFiles) {
      if (!shouldHighlightPatch(this.fileLineLength, registerHighlighter)) {
        this.#oldFileSyntaxLines ??= {};
        this.#newFileSyntaxLines ??= {};
        return;
      }
      this.#oldFileResult ??= this.#patchFiles.old.createSyntaxFile();
      this.#newFileResult ??= this.#patchFiles.new.createSyntaxFile();
    }

    this.#oldFileResult?.doSyntax({ registerHighlighter, theme: this.#theme });

    this.#oldFileSyntaxLines = this.#oldFileResult?.syntaxFile;

    this.#newFileResult?.doSyntax({ registerHighlighter, theme: this.#theme });

    this.#newFileSyntaxLines = this.#newFileResult?.syntaxFile;
  }

  #doSyntax({ registerHighlighter }: { registerHighlighter?: Omit<DiffHighlighter, "getHighlighterEngine"> } = {}) {
    if (this.#composeByMerge && !this.#composeByFullMerge) {
      if (__DEV__) {
        console.error(
          "[@git-diff-view/core] Syntax highlighting failed because the file data is missing on this merged instance. Use `_getFullBundle` and `_mergeFullBundle` instead of `getBundle` and `mergeBundle`."
        );
      }

      return;
    }

    this.#composeSyntax({ registerHighlighter });

    this.#syncSyntax();
  }

  #getOldDiffLine(lineNumber: number | null) {
    if (!lineNumber) return;
    return this.#oldFileDiffLines?.[lineNumber];
  }

  #getNewDiffLine(lineNumber: number | null) {
    if (!lineNumber) return;
    return this.#newFileDiffLines?.[lineNumber];
  }

  #getOldRawLine(lineNumber: number) {
    return this.#patchFiles?.old.rawLine(lineNumber) ?? this.#oldFileLines?.[lineNumber];
  }

  #getNewRawLine(lineNumber: number) {
    return this.#patchFiles?.new.rawLine(lineNumber) ?? this.#newFileLines?.[lineNumber];
  }

  #getOldSyntaxLine(lineNumber: number) {
    return this.#oldFileSyntaxLines?.[lineNumber];
  }

  #getNewSyntaxLine(lineNumber: number) {
    return this.#newFileSyntaxLines?.[lineNumber];
  }

  initId() {
    let id = "-diff--" + Math.random().toString().slice(2);

    while (idSet.has(id)) {
      id = "-diff--" + Math.random().toString().slice(2);
    }

    idSet.add(id);

    this.#id = id;
  }

  getId() {
    return this.#id;
  }

  clearId() {
    idSet.delete(this.#id);
  }

  initTheme(theme?: "light" | "dark") {
    this.#theme = theme || this.#theme || "light";
  }

  initRaw() {
    if (this.#hasInitRaw) return;
    this.#doFile();
    this.#composeRaw();
    this.#doDiff();
    this.#composeDiff();
    this.#composeFile();
    this.#syncSyntax();
    this.#hasInitRaw = true;
    if (__DEV__) {
      if (this._diffList.some((l) => l) && !this.#diffLines?.length) {
        console.warn(
          "[@git-diff-view/core] No hunks found in the diff string. Please check the diff format and content."
        );
      }
    }
  }

  initSyntax({ registerHighlighter }: { registerHighlighter?: DiffFileHighlighter } = {}) {
    if (
      this.#hasInitSyntax &&
      (registerHighlighter
        ? registerHighlighter.name === this.#highlighterName && registerHighlighter.type === this.#highlighterType
        : true)
    ) {
      if (!this.#patchFiles) {
        this.#newFileSyntaxLines = this.#newFileResult?.syntaxFile;
        this.#oldFileSyntaxLines = this.#oldFileResult?.syntaxFile;
      }

      return;
    }

    this.#doSyntax({ registerHighlighter });

    this.#composeDiff();

    this.#hasInitSyntax = true;
  }

  init() {
    this.initRaw();
    this.initSyntax();
  }

  buildSplitDiffLines() {
    if (this.#hasBuildSplit) return;
    this.#clearLineNumberIndex();
    // Copy any bundled index only once, so building does not mutate a shared bundle.
    let hunkLines: Record<string, DiffHunkItem> | undefined;
    let oldFileLineNumber = 1;
    let newFileLineNumber = 1;
    let prevIsHidden = true;
    let hideStart = Infinity;
    const maxOldFileLineNumber = this.#patchFiles?.old.length ?? this.#oldFileResult?.maxLineNumber ?? 0;
    const maxNewFileLineNumber = this.#patchFiles?.new.length ?? this.#newFileResult?.maxLineNumber ?? 0;

    if (
      __DEV__ &&
      !this.#patchFiles &&
      !this.#oldFileResult &&
      !this.#newFileResult &&
      this.#composeByMerge &&
      !this.#composeByFullMerge
    ) {
      console.error(
        "[@git-diff-view/core] `buildSplitDiffLines` requires the file content, which is missing on this merged instance. Use `_getFullBundle` and `_mergeFullBundle` instead of `getBundle` and `mergeBundle`."
      );
    }

    while (oldFileLineNumber <= maxOldFileLineNumber || newFileLineNumber <= maxNewFileLineNumber) {
      const oldDiffLine = this.#getOldDiffLine(oldFileLineNumber);
      const newDiffLine = this.#getNewDiffLine(newFileLineNumber);
      const oldRawLine = this.#getOldRawLine(oldFileLineNumber);
      const newRawLine = this.#getNewRawLine(newFileLineNumber);
      const oldLineHasChange = DiffLine.prototype.isIncludeableLine.call(oldDiffLine || {});
      const newLineHasChange = DiffLine.prototype.isIncludeableLine.call(newDiffLine || {});
      const len = this.#splitRightLines.length;
      const isHidden = !oldDiffLine && !newDiffLine;

      // A deletion has no line number on the new side: nothing was consumed from the new file, so
      // `newFileLineNumber` must stay put. Advancing it here is what shifted every row after a `-U0`
      // hunk (issue #77) — with zero context there is no new-side diff line to pair the deletion with.
      if (oldDiffLine && !newDiffLine && oldDiffLine.newLineNumber && oldDiffLine.newLineNumber > newFileLineNumber) {
        newFileLineNumber = this.#patchFiles
          ? Math.min(oldDiffLine.newLineNumber, this.#patchFiles.new.nextLine(newFileLineNumber))
          : newFileLineNumber + 1;
        continue;
      }

      // The mirrored case: an addition has no line number on the old side.
      if (newDiffLine && !oldDiffLine && newDiffLine.oldLineNumber && newDiffLine.oldLineNumber > oldFileLineNumber) {
        oldFileLineNumber = this.#patchFiles
          ? Math.min(newDiffLine.oldLineNumber, this.#patchFiles.old.nextLine(oldFileLineNumber))
          : oldFileLineNumber + 1;
        continue;
      }

      if (isHidden && this.#patchFiles) {
        const next = skipPatchGap(this.#patchFiles, oldFileLineNumber, newFileLineNumber);
        if (!next) break;
        [oldFileLineNumber, newFileLineNumber] = next;
        continue;
      }

      if (!oldDiffLine && !oldRawLine && !newDiffLine && !newRawLine) break;

      if (!oldDiffLine && !newDiffLine) {
        if (this.#oldFilePlaceholderLines?.[oldFileLineNumber] && this.#newFilePlaceholderLines?.[newFileLineNumber]) {
          oldFileLineNumber++;
          newFileLineNumber++;
          continue;
        }
        if (!oldRawLine && this.#newFilePlaceholderLines?.[newFileLineNumber]) {
          newFileLineNumber++;
          continue;
        }
        if (!newRawLine && this.#oldFilePlaceholderLines?.[oldFileLineNumber]) {
          oldFileLineNumber++;
          continue;
        }
      }

      if ((oldLineHasChange && newLineHasChange) || (!oldLineHasChange && !newLineHasChange)) {
        this.#splitLeftLines.push({
          lineNumber: oldFileLineNumber++,
          value: oldRawLine,
          diff: oldDiffLine,
          isHidden,
          _isHidden: isHidden,
        });
        this.#splitRightLines.push({
          lineNumber: newFileLineNumber++,
          value: newRawLine,
          diff: newDiffLine,
          isHidden,
          _isHidden: isHidden,
        });
      } else if (oldLineHasChange) {
        this.#splitLeftLines.push({
          lineNumber: oldFileLineNumber++,
          value: oldRawLine,
          diff: oldDiffLine,
          isHidden,
          _isHidden: isHidden,
        });
        this.#splitRightLines.push({});
      } else if (newLineHasChange) {
        this.#splitLeftLines.push({});
        this.#splitRightLines.push({
          lineNumber: newFileLineNumber++,
          value: newRawLine,
          diff: newDiffLine,
          isHidden,
          _isHidden: isHidden,
        });
      }

      if (!prevIsHidden && isHidden) {
        hideStart = len;
      }

      if (isHidden) {
        this.hasSomeLineCollapsed = true;
      }

      prevIsHidden = isHidden;

      if (oldDiffLine?.prevHunkLine || newDiffLine?.prevHunkLine) {
        const prevHunkLine = oldDiffLine?.prevHunkLine || newDiffLine?.prevHunkLine;
        if (prevHunkLine) {
          if (prevHunkLine.isFirst) {
            if (__DEV__ && Number.isFinite(hideStart)) {
              console.warn("[@git-diff-view/core] The first hunk cannot have a previous diff line.");
            }
            // `len` is the index of the row being pushed, i.e. of this hunk's first body line, so the
            // rows in front of the first hunk are exactly `[0, len)` — unlike `hunkInfo.newStartIndex`
            // this stays right for a fragment whose earlier hunks were stripped.
            prevHunkLine.splitInfo = {
              ...prevHunkLine.hunkInfo,

              startHiddenIndex: 0,
              endHiddenIndex: len,
              plainText: prevHunkLine.text,

              _startHiddenIndex: 0,
              _endHiddenIndex: len,
              _plainText: prevHunkLine.text,
            };
            hideStart = Infinity;
          } else if (Number.isFinite(hideStart)) {
            prevHunkLine.splitInfo = {
              ...prevHunkLine.hunkInfo,

              startHiddenIndex: hideStart,
              endHiddenIndex: len,
              plainText: prevHunkLine.text,

              _startHiddenIndex: hideStart,
              _endHiddenIndex: len,
              _plainText: prevHunkLine.text,
            };
            hideStart = Infinity;
          }
          (hunkLines ??= { ...this.#splitHunksLines })[len] = prevHunkLine;
        }
      }
    }

    // have last hunk
    if (Number.isFinite(hideStart)) {
      const lastDiff = new DiffLine("", DiffLineType.Hunk, null, null, null);
      const lastHunk = lastDiff as DiffHunkItem;
      lastHunk.isLast = true;
      lastHunk.splitInfo = {
        startHiddenIndex: hideStart,
        endHiddenIndex: this.#splitRightLines.length,

        _startHiddenIndex: hideStart,
        _endHiddenIndex: this.#splitRightLines.length,

        // just for placeholder
        plainText: "",
        oldStartIndex: 0,
        newStartIndex: 0,
        oldLength: 0,
        newLength: 0,

        _plainText: "",
        _oldStartIndex: 0,
        _newStartIndex: 0,
        _oldLength: 0,
        _newLength: 0,
      };
      (hunkLines ??= { ...this.#splitHunksLines })[this.#splitRightLines.length] = lastHunk;
      hideStart = Infinity;
    }

    this.#splitHunksLines = hunkLines ?? this.#splitHunksLines;

    this.splitLineLength = this.#splitRightLines.length;

    this.#hasBuildSplit = true;

    this.notifyAll();
  }

  buildUnifiedDiffLines() {
    if (this.#hasBuildUnified) return;
    this.#clearLineNumberIndex();
    // Copy any bundled index only once, so building does not mutate a shared bundle.
    let hunkLines: Record<string, DiffHunkItem> | undefined;
    let oldFileLineNumber = 1;
    let newFileLineNumber = 1;
    let prevIsHidden = true;
    let hideStart = Infinity;
    const maxOldFileLineNumber = this.#patchFiles?.old.length ?? this.#oldFileResult?.maxLineNumber ?? 0;
    const maxNewFileLineNumber = this.#patchFiles?.new.length ?? this.#newFileResult?.maxLineNumber ?? 0;

    if (
      __DEV__ &&
      !this.#patchFiles &&
      !this.#oldFileResult &&
      !this.#newFileResult &&
      this.#composeByMerge &&
      !this.#composeByFullMerge
    ) {
      console.error(
        "[@git-diff-view/core] `buildUnifiedDiffLines` requires the file content, which is missing on this merged instance. Use `_getFullBundle` and `_mergeFullBundle` instead of `getBundle` and `mergeBundle`."
      );
    }

    while (oldFileLineNumber <= maxOldFileLineNumber || newFileLineNumber <= maxNewFileLineNumber) {
      const oldRawLine = this.#getOldRawLine(oldFileLineNumber);
      const oldDiffLine = this.#getOldDiffLine(oldFileLineNumber);
      const newRawLine = this.#getNewRawLine(newFileLineNumber);
      const newDiffLine = this.#getNewDiffLine(newFileLineNumber);
      const oldLineHasChange = DiffLine.prototype.isIncludeableLine.call(oldDiffLine || {});
      const newLineHasChange = DiffLine.prototype.isIncludeableLine.call(newDiffLine || {});
      const len = this.#unifiedLines.length;
      const isHidden = !oldDiffLine && !newDiffLine;

      // A deletion has no line number on the new side: nothing was consumed from the new file, so
      // `newFileLineNumber` must stay put. Advancing it here is what shifted every row after a `-U0`
      // hunk (issue #77) — with zero context there is no new-side diff line to pair the deletion with.
      if (oldDiffLine && !newDiffLine && oldDiffLine.newLineNumber && oldDiffLine.newLineNumber > newFileLineNumber) {
        newFileLineNumber = this.#patchFiles
          ? Math.min(oldDiffLine.newLineNumber, this.#patchFiles.new.nextLine(newFileLineNumber))
          : newFileLineNumber + 1;
        continue;
      }

      // The mirrored case: an addition has no line number on the old side.
      if (newDiffLine && !oldDiffLine && newDiffLine.oldLineNumber && newDiffLine.oldLineNumber > oldFileLineNumber) {
        oldFileLineNumber = this.#patchFiles
          ? Math.min(newDiffLine.oldLineNumber, this.#patchFiles.old.nextLine(oldFileLineNumber))
          : oldFileLineNumber + 1;
        continue;
      }

      if (isHidden && this.#patchFiles) {
        const next = skipPatchGap(this.#patchFiles, oldFileLineNumber, newFileLineNumber);
        if (!next) break;
        [oldFileLineNumber, newFileLineNumber] = next;
        continue;
      }

      if (!oldRawLine && !newRawLine && !newDiffLine && !oldDiffLine) break;

      if (!oldDiffLine && !newDiffLine) {
        if (this.#oldFilePlaceholderLines?.[oldFileLineNumber] && this.#newFilePlaceholderLines?.[newFileLineNumber]) {
          oldFileLineNumber++;
          newFileLineNumber++;
          continue;
        }
        if (!oldRawLine && this.#newFilePlaceholderLines?.[newFileLineNumber]) {
          newFileLineNumber++;
          continue;
        }
        if (!newRawLine && this.#oldFilePlaceholderLines?.[oldFileLineNumber]) {
          oldFileLineNumber++;
          continue;
        }
      }

      if (!oldLineHasChange && !newLineHasChange) {
        this.#unifiedLines.push({
          oldLineNumber: oldFileLineNumber++,
          newLineNumber: newFileLineNumber++,
          value: newRawLine,
          diff: newDiffLine,
          isHidden,
          _isHidden: isHidden,
        });
      } else if (oldLineHasChange) {
        this.#unifiedLines.push({
          oldLineNumber: oldFileLineNumber++,
          value: oldRawLine,
          diff: oldDiffLine,
          isHidden,
          _isHidden: isHidden,
        });
      } else if (newLineHasChange) {
        this.#unifiedLines.push({
          newLineNumber: newFileLineNumber++,
          value: newRawLine,
          diff: newDiffLine,
          isHidden,
          _isHidden: isHidden,
        });
      }

      if (!prevIsHidden && isHidden) {
        hideStart = len;
      }

      if (isHidden) {
        this.hasSomeLineCollapsed = true;
      }

      prevIsHidden = isHidden;

      if (oldDiffLine?.prevHunkLine || newDiffLine?.prevHunkLine) {
        const prevHunkLine = oldDiffLine?.prevHunkLine || newDiffLine?.prevHunkLine;
        if (prevHunkLine) {
          if (prevHunkLine.isFirst) {
            if (__DEV__ && Number.isFinite(hideStart)) {
              console.warn("[@git-diff-view/core] The first hunk cannot have a previous diff line.");
            }
            // `len` is the index of the row being pushed, i.e. of this hunk's first body line, so the
            // rows in front of the first hunk are exactly `[0, len)` — unlike `hunkInfo.newStartIndex`
            // this stays right for a fragment whose earlier hunks were stripped.
            prevHunkLine.unifiedInfo = {
              ...prevHunkLine.hunkInfo,

              startHiddenIndex: 0,
              endHiddenIndex: len,
              plainText: prevHunkLine.text,

              _startHiddenIndex: 0,
              _endHiddenIndex: len,
              _plainText: prevHunkLine.text,
            };
            hideStart = Infinity;
          } else if (Number.isFinite(hideStart)) {
            prevHunkLine.unifiedInfo = {
              ...prevHunkLine.hunkInfo,

              startHiddenIndex: hideStart,
              endHiddenIndex: len,
              plainText: prevHunkLine.text,

              _startHiddenIndex: hideStart,
              _endHiddenIndex: len,
              _plainText: prevHunkLine.text,
            };
            hideStart = Infinity;
          }
          (hunkLines ??= { ...this.#unifiedHunksLines })[len] = prevHunkLine;
        }
      }
    }

    // have last hunk
    if (Number.isFinite(hideStart)) {
      const lastDiff = new DiffLine("", DiffLineType.Hunk, null, null, null);
      const lastHunk = lastDiff as DiffHunkItem;
      lastHunk.isLast = true;
      lastHunk.unifiedInfo = {
        startHiddenIndex: hideStart,
        endHiddenIndex: this.#unifiedLines.length,

        _startHiddenIndex: hideStart,
        _endHiddenIndex: this.#unifiedLines.length,
        // just for placeholder

        plainText: "",
        oldStartIndex: 0,
        newStartIndex: 0,
        oldLength: 0,
        newLength: 0,

        _plainText: "",
        _oldStartIndex: 0,
        _newStartIndex: 0,
        _oldLength: 0,
        _newLength: 0,
      };
      (hunkLines ??= { ...this.#unifiedHunksLines })[this.#unifiedLines.length] = lastHunk;
      hideStart = Infinity;
    }

    this.#unifiedHunksLines = hunkLines ?? this.#unifiedHunksLines;

    this.unifiedLineLength = this.#unifiedLines.length;

    this.#hasBuildUnified = true;

    this.notifyAll();
  }

  #clearLineNumberIndex() {
    this.#splitLineNumberIndex = undefined;
    this.#unifiedLineNumberIndex = undefined;
  }

  #getSplitLineNumberIndex(side: SplitSide) {
    if (!this.#splitLineNumberIndex) {
      this.#splitLineNumberIndex = {
        old: buildLineNumberIndex(this.#splitLeftLines, (item) => item.lineNumber),
        new: buildLineNumberIndex(this.#splitRightLines, (item) => item.lineNumber),
      };
    }

    return side === SplitSide.old ? this.#splitLineNumberIndex.old : this.#splitLineNumberIndex.new;
  }

  #getUnifiedLineNumberIndex(side: SplitSide) {
    if (!this.#unifiedLineNumberIndex) {
      this.#unifiedLineNumberIndex = {
        old: buildLineNumberIndex(this.#unifiedLines, (item) => item.oldLineNumber),
        new: buildLineNumberIndex(this.#unifiedLines, (item) => item.newLineNumber),
      };
    }

    return side === SplitSide.old ? this.#unifiedLineNumberIndex.old : this.#unifiedLineNumberIndex.new;
  }

  getSplitLeftLine = (index: number) => {
    return this.#splitLeftLines[index];
  };

  getSplitLineByLineNumber = (lineNumber: number, side: SplitSide) => {
    const index = this.#getSplitLineNumberIndex(side).get(lineNumber);

    if (index === undefined) return;

    return (side === SplitSide.old ? this.#splitLeftLines : this.#splitRightLines)[index];
  };

  getSplitLineIndexByLineNumber = (lineNumber: number, side: SplitSide) => {
    return this.#getSplitLineNumberIndex(side).get(lineNumber) ?? -1;
  };

  getSplitRightLine = (index: number) => {
    return this.#splitRightLines[index];
  };

  getSplitHunkLine = (index: number) => {
    return this.#splitHunksLines?.[index];
  };

  onSplitHunkExpand = (dir: "up" | "down" | "all" | "up-all" | "down-all", index: number, needTrigger = true) => {
    if (!this.getExpandEnabled()) return;

    const current = this.#splitHunksLines?.[index];

    if (!current || !current.splitInfo) return;

    if (dir === "all") {
      for (let i = current.splitInfo.startHiddenIndex; i < current.splitInfo.endHiddenIndex; i++) {
        const leftLine = this.#splitLeftLines[i];
        const rightLine = this.#splitRightLines[i];
        if (leftLine?.isHidden) leftLine.isHidden = false;
        if (rightLine?.isHidden) rightLine.isHidden = false;
      }
      current.splitInfo = {
        ...current.splitInfo,
        ...current.hunkInfo,
        plainText: current.text,
        startHiddenIndex: current.splitInfo.endHiddenIndex,
      };
    } else if (dir === "down") {
      // clamp to the hunk's own end so an overshoot can not reveal lines guarded by another hunk bar
      const targetStartHiddenIndex = Math.min(
        current.splitInfo.startHiddenIndex + composeLen,
        current.splitInfo.endHiddenIndex
      );
      for (let i = current.splitInfo.startHiddenIndex; i < targetStartHiddenIndex; i++) {
        const leftLine = this.#splitLeftLines[i];
        const rightLine = this.#splitRightLines[i];
        if (leftLine?.isHidden) leftLine.isHidden = false;
        if (rightLine?.isHidden) rightLine.isHidden = false;
      }
      if (current.isLast) {
        current.splitInfo = {
          ...current.splitInfo,
          startHiddenIndex: targetStartHiddenIndex,
        };
      } else {
        current.splitInfo = {
          ...current.splitInfo,
          startHiddenIndex: targetStartHiddenIndex,
          plainText: `@@ -${current.splitInfo.oldStartIndex},${current.splitInfo.oldLength} +${current.splitInfo.newStartIndex},${current.splitInfo.newLength}`,
        };
      }
    } else if (dir === "down-all") {
      for (let i = current.splitInfo.startHiddenIndex; i < current.splitInfo.endHiddenIndex; i++) {
        const leftLine = this.#splitLeftLines[i];
        const rightLine = this.#splitRightLines[i];
        if (leftLine?.isHidden) leftLine.isHidden = false;
        if (rightLine?.isHidden) rightLine.isHidden = false;
      }
      current.splitInfo = {
        ...current.splitInfo,
        plainText: "",
        startHiddenIndex: current.splitInfo.endHiddenIndex,
      };
    } else if (dir === "up") {
      if (current.isLast) {
        if (__DEV__) {
          console.warn("[@git-diff-view/core] The last hunk cannot be expanded upward.");
        }
        return;
      }
      // clamp to the hunk's own start so a short gap reveals only the rows this bar guards
      const targetEndHiddenIndex = Math.max(
        current.splitInfo.endHiddenIndex - composeLen,
        current.splitInfo.startHiddenIndex
      );
      for (let i = targetEndHiddenIndex; i < current.splitInfo.endHiddenIndex; i++) {
        const leftLine = this.#splitLeftLines[i];
        const rightLine = this.#splitRightLines[i];
        if (leftLine?.isHidden) leftLine.isHidden = false;
        if (rightLine?.isHidden) rightLine.isHidden = false;
      }
      const expandLen = current.splitInfo.endHiddenIndex - targetEndHiddenIndex;
      const oldStartIndex = current.splitInfo.oldStartIndex - expandLen;
      const oldLength = current.splitInfo.oldLength + expandLen;
      const newStartIndex = current.splitInfo.newStartIndex - expandLen;
      const newLength = current.splitInfo.newLength + expandLen;
      current.splitInfo = {
        ...current.splitInfo,
        endHiddenIndex: targetEndHiddenIndex,
        oldStartIndex,
        oldLength,
        newStartIndex,
        newLength,
        plainText: `@@ -${oldStartIndex},${oldLength} +${newStartIndex},${newLength}`,
      };

      delete this.#splitHunksLines?.[index];

      this.#splitHunksLines![current.splitInfo.endHiddenIndex] = current;
    } else if (dir === "up-all") {
      if (current.isLast) {
        if (__DEV__) {
          console.warn("[@git-diff-view/core] The last hunk cannot be expanded upward.");
        }
        return;
      }
      for (let i = current.splitInfo.startHiddenIndex; i < current.splitInfo.endHiddenIndex; i++) {
        const leftLine = this.#splitLeftLines[i];
        const rightLine = this.#splitRightLines[i];
        if (leftLine?.isHidden) leftLine.isHidden = false;
        if (rightLine?.isHidden) rightLine.isHidden = false;
      }
      current.splitInfo = {
        ...current.splitInfo,
        plainText: "",
        endHiddenIndex: current.splitInfo.startHiddenIndex,
      };

      delete this.#splitHunksLines?.[index];

      this.#splitHunksLines![current.splitInfo.endHiddenIndex] = current;
    }

    if (needTrigger) {
      this.notifyAll();
    }
  };

  getUnifiedLine = (index: number) => {
    return this.#unifiedLines[index];
  };

  getUnifiedLineByLineNumber = (lineNumber: number, side: SplitSide) => {
    const index = this.#getUnifiedLineNumberIndex(side).get(lineNumber);

    if (index === undefined) return;

    return this.#unifiedLines[index];
  };

  getUnifiedLineIndexByLineNumber = (lineNumber: number, side: SplitSide) => {
    return this.#getUnifiedLineNumberIndex(side).get(lineNumber) ?? -1;
  };

  getUnifiedHunkLine = (index: number) => {
    return this.#unifiedHunksLines?.[index];
  };

  // TODO! support rollback?
  onUnifiedHunkExpand = (dir: "up" | "down" | "all" | "up-all" | "down-all", index: number, needTrigger = true) => {
    if (!this.getExpandEnabled()) return;

    const current = this.#unifiedHunksLines?.[index];

    if (!current || !current.unifiedInfo) return;

    if (dir === "all") {
      for (let i = current.unifiedInfo.startHiddenIndex; i < current.unifiedInfo.endHiddenIndex; i++) {
        const unifiedLine = this.#unifiedLines?.[i];
        if (unifiedLine?.isHidden) {
          unifiedLine.isHidden = false;
        }
      }
      current.unifiedInfo = {
        ...current.unifiedInfo,
        ...current.hunkInfo,
        plainText: current.text,
        startHiddenIndex: current.unifiedInfo.endHiddenIndex,
      };
    } else if (dir === "down") {
      // clamp to the hunk's own end so an overshoot can not reveal lines guarded by another hunk bar
      const targetStartHiddenIndex = Math.min(
        current.unifiedInfo.startHiddenIndex + composeLen,
        current.unifiedInfo.endHiddenIndex
      );
      for (let i = current.unifiedInfo.startHiddenIndex; i < targetStartHiddenIndex; i++) {
        const unifiedLine = this.#unifiedLines[i];
        if (unifiedLine?.isHidden) unifiedLine.isHidden = false;
      }
      if (current.isLast) {
        current.unifiedInfo = {
          ...current.unifiedInfo,
          startHiddenIndex: targetStartHiddenIndex,
        };
      } else {
        current.unifiedInfo = {
          ...current.unifiedInfo,
          startHiddenIndex: targetStartHiddenIndex,
          plainText: `@@ -${current.unifiedInfo.oldStartIndex},${current.unifiedInfo.oldLength} +${current.unifiedInfo.newStartIndex},${current.unifiedInfo.newLength}`,
        };
      }
    } else if (dir === "down-all") {
      for (let i = current.unifiedInfo.startHiddenIndex; i < current.unifiedInfo.endHiddenIndex; i++) {
        const unifiedLine = this.#unifiedLines[i];
        if (unifiedLine?.isHidden) unifiedLine.isHidden = false;
      }
      current.unifiedInfo = {
        ...current.unifiedInfo,
        plainText: "",
        startHiddenIndex: current.unifiedInfo.endHiddenIndex,
      };
    } else if (dir === "up") {
      if (current.isLast) {
        if (__DEV__) {
          console.warn("[@git-diff-view/core] The last hunk cannot be expanded upward.");
        }
        return;
      }
      // clamp to the hunk's own start so a short gap reveals only the rows this bar guards
      const targetEndHiddenIndex = Math.max(
        current.unifiedInfo.endHiddenIndex - composeLen,
        current.unifiedInfo.startHiddenIndex
      );
      for (let i = targetEndHiddenIndex; i < current.unifiedInfo.endHiddenIndex; i++) {
        const unifiedLine = this.#unifiedLines[i];
        if (unifiedLine?.isHidden) unifiedLine.isHidden = false;
      }
      const expandLen = current.unifiedInfo.endHiddenIndex - targetEndHiddenIndex;
      const oldStartIndex = current.unifiedInfo.oldStartIndex - expandLen;
      const oldLength = current.unifiedInfo.oldLength + expandLen;
      const newStartIndex = current.unifiedInfo.newStartIndex - expandLen;
      const newLength = current.unifiedInfo.newLength + expandLen;
      current.unifiedInfo = {
        ...current.unifiedInfo,
        endHiddenIndex: targetEndHiddenIndex,
        oldStartIndex,
        oldLength,
        newStartIndex,
        newLength,
        plainText: `@@ -${oldStartIndex},${oldLength} +${newStartIndex},${newLength}`,
      };

      delete this.#unifiedHunksLines?.[index];

      this.#unifiedHunksLines![current.unifiedInfo.endHiddenIndex] = current;
    } else if (dir === "up-all") {
      if (current.isLast) {
        if (__DEV__) {
          console.warn("[@git-diff-view/core] The last hunk cannot be expanded upward.");
        }
        return;
      }
      for (let i = current.unifiedInfo.startHiddenIndex; i < current.unifiedInfo.endHiddenIndex; i++) {
        const unifiedLine = this.#unifiedLines[i];
        if (unifiedLine?.isHidden) unifiedLine.isHidden = false;
      }
      current.unifiedInfo = {
        ...current.unifiedInfo,
        plainText: "",
        endHiddenIndex: current.unifiedInfo.startHiddenIndex,
      };

      delete this.#unifiedHunksLines?.[index];

      this.#unifiedHunksLines![current.unifiedInfo.endHiddenIndex] = current;
    }

    if (needTrigger) {
      this.notifyAll();
    }
  };

  onAllExpand = (mode: "split" | "unified") => {
    if (!this.getExpandEnabled()) return;

    if (mode === "split") {
      Object.keys(this.#splitHunksLines || {}).forEach((key) => {
        this.onSplitHunkExpand("all", +key, false);
      });
      this.#hasExpandSplitAll.state = true;
    } else {
      Object.keys(this.#unifiedHunksLines || {}).forEach((key) => {
        this.onUnifiedHunkExpand("all", +key, false);
      });
      this.#hasExpandUnifiedAll.state = true;
    }

    this.notifyAll();
  };

  get hasExpandSplitAll() {
    return this.#hasExpandSplitAll.state;
  }

  get hasExpandUnifiedAll() {
    return this.#hasExpandUnifiedAll.state;
  }

  onAllCollapse = (mode: "split" | "unified") => {
    if (!this.getExpandEnabled()) return;

    if (mode === "split") {
      Object.values(this.#splitLeftLines || {}).forEach((item) => {
        if (!item.isHidden && item._isHidden) {
          item.isHidden = item._isHidden;
        }
      });
      Object.values(this.#splitRightLines || {}).forEach((item) => {
        if (!item.isHidden && item._isHidden) {
          item.isHidden = item._isHidden;
        }
      });
      Object.values(this.#splitHunksLines || {}).forEach((item) => {
        if (!item.splitInfo) return;
        item.splitInfo = {
          ...item.splitInfo,
          oldStartIndex: item.splitInfo._oldStartIndex,
          oldLength: item.splitInfo._oldLength,
          newStartIndex: item.splitInfo._newStartIndex,
          newLength: item.splitInfo._newLength,
          startHiddenIndex: item.splitInfo._startHiddenIndex,
          endHiddenIndex: item.splitInfo._endHiddenIndex,
          plainText: item.splitInfo._plainText,
        };
      });
      Object.keys(this.#splitHunksLines || {}).forEach((key) => {
        const item = this.#splitHunksLines![key];
        if (!item.splitInfo) return;
        if (item.splitInfo.endHiddenIndex !== +key) {
          delete this.#splitHunksLines![key];

          this.#splitHunksLines![item.splitInfo.endHiddenIndex] = item;
        }
      });
      this.#hasExpandSplitAll.state = false;
    } else {
      Object.values(this.#unifiedLines || {}).forEach((item) => {
        if (!item.isHidden && item._isHidden) {
          item.isHidden = item._isHidden;
        }
      });
      Object.values(this.#unifiedHunksLines || {}).forEach((item) => {
        if (!item.unifiedInfo) return;
        item.unifiedInfo = {
          ...item.unifiedInfo,
          oldStartIndex: item.unifiedInfo._oldStartIndex,
          oldLength: item.unifiedInfo._oldLength,
          newStartIndex: item.unifiedInfo._newStartIndex,
          newLength: item.unifiedInfo._newLength,
          startHiddenIndex: item.unifiedInfo._startHiddenIndex,
          endHiddenIndex: item.unifiedInfo._endHiddenIndex,
          plainText: item.unifiedInfo._plainText,
        };
      });
      Object.keys(this.#unifiedHunksLines || {}).forEach((key) => {
        const item = this.#unifiedHunksLines![key];
        if (!item.unifiedInfo) return;
        if (item.unifiedInfo.endHiddenIndex !== +key) {
          delete this.#unifiedHunksLines![key];

          this.#unifiedHunksLines![item.unifiedInfo.endHiddenIndex] = item;
        }
      });
      this.#hasExpandUnifiedAll.state = false;
    }

    this.notifyAll();
  };

  getOldFileContent = () => {
    return this.#patchFiles?.old.content() ?? this.#oldFileResult?.raw;
  };

  getNewFileContent = () => {
    return this.#patchFiles?.new.content() ?? this.#newFileResult?.raw;
  };

  getOldPlainLine = (lineNumber: number) => {
    return this.#patchFiles?.old.plainLine(lineNumber) ?? this.#oldFilePlainLines?.[lineNumber];
  };

  getOldSyntaxLine = (lineNumber: number) => {
    return this.#oldFileSyntaxLines?.[lineNumber];
  };

  getNewPlainLine = (lineNumber: number) => {
    return this.#patchFiles?.new.plainLine(lineNumber) ?? this.#newFilePlainLines?.[lineNumber];
  };

  getNewSyntaxLine = (lineNumber: number) => {
    return this.#newFileSyntaxLines?.[lineNumber];
  };

  // TODO improve
  subscribe = (listener: (() => void) & { isSyncExternal?: boolean }) => {
    this.#listeners.add(listener);

    return () => {
      this.#listeners.delete(listener);
    };
  };

  notifyAll = (skipSyncExternal?: boolean) => {
    this.#updateCount++;

    this.#listeners.forEach((f) => {
      if (skipSyncExternal && f.isSyncExternal) {
        return;
      }
      f();
    });

    // support update from outside instance
    this.#clonedInstance.forEach((_, instance) => {
      instance.notifyAll(true);
    });
  };

  getUpdateCount = () => this.#updateCount;

  getContentVersion = () => this.#contentVersion;

  getExpandEnabled = () => !this.#composeByDiff && !this.#composeByRange;

  getBundle = () => this.#getBundle(false);

  #getBundle(compact: boolean) {
    const oldPatch = compact ? undefined : this.#patchFiles?.old.denseBundle();
    const newPatch = compact ? undefined : this.#patchFiles?.new.denseBundle();
    // common
    const hasInitRaw = this.#hasInitRaw;
    const hasInitSyntax = this.#hasInitSyntax;
    const hasBuildSplit = this.#hasBuildSplit;
    const hasBuildUnified = this.#hasBuildUnified;
    const oldFileLines = oldPatch?.rawLines ?? this.#oldFileLines;
    const oldFileDiffLines = this.#oldFileDiffLines;
    const oldFilePlainLines = oldPatch?.plainLines ?? this.#oldFilePlainLines;
    const oldFileSyntaxLines = this.#oldFileSyntaxLines;
    const oldFilePlaceholderLines = oldPatch?.placeholderLines ?? this.#oldFilePlaceholderLines;
    const newFileLines = newPatch?.rawLines ?? this.#newFileLines;
    const newFileDiffLines = this.#newFileDiffLines;
    const newFilePlainLines = newPatch?.plainLines ?? this.#newFilePlainLines;
    const newFileSyntaxLines = this.#newFileSyntaxLines;
    const newFilePlaceholderLines = newPatch?.placeholderLines ?? this.#newFilePlaceholderLines;
    const splitLineLength = this.splitLineLength;
    const unifiedLineLength = this.unifiedLineLength;
    const fileLineLength = this.fileLineLength;
    const additionLength = this.additionLength;
    const deletionLength = this.deletionLength;
    const composeByDiff = this.#composeByDiff;
    const composeByRange = this.#composeByRange;
    const highlighterName = this.#highlighterName;
    const highlighterType = this.#highlighterType;
    const hasSomeLineCollapsed = this.hasSomeLineCollapsed;
    const hasExpandSplitAll = this.#hasExpandSplitAll;
    const hasExpandUnifiedAll = this.#hasExpandUnifiedAll;

    // split
    const splitLeftLines = this.#splitLeftLines;
    const splitRightLines = this.#splitRightLines;
    const splitHunkLines = this.#splitHunksLines;

    // unified
    const unifiedLines = this.#unifiedLines;
    const unifiedHunkLines = this.#unifiedHunksLines;

    const version = this._version_;
    const theme = this.#theme;

    return {
      hasInitRaw,
      hasInitSyntax,
      hasBuildSplit,
      hasBuildUnified,
      oldFileLines,
      oldFileDiffLines,
      oldFilePlainLines,
      oldFileSyntaxLines,
      oldFilePlaceholderLines,
      newFileLines,
      newFileDiffLines,
      newFilePlainLines,
      newFileSyntaxLines,
      newFilePlaceholderLines,
      splitLineLength,
      unifiedLineLength,
      fileLineLength,
      additionLength,
      deletionLength,
      splitLeftLines,
      splitRightLines,
      splitHunkLines,
      unifiedLines,
      unifiedHunkLines,

      highlighterName,
      highlighterType,
      composeByDiff,
      composeByRange,
      hasSomeLineCollapsed,
      hasExpandSplitAll,
      hasExpandUnifiedAll,

      version,

      theme,

      isFullMerge: false,
    };
  }

  mergeBundle = (data: ReturnType<DiffFile["getBundle"]> & PatchBundleState, notifyUpdate = true) => {
    const previousPatchFiles = this.#patchFiles;
    if (data.patchFiles) {
      this.#patchFiles = {
        old: new PatchFile(
          data.patchFiles.old,
          data.fileLineLength,
          data.oldFileLines || {},
          data.oldFilePlainLines || {}
        ),
        new: new PatchFile(
          data.patchFiles.new,
          data.fileLineLength,
          data.newFileLines || {},
          data.newFilePlainLines || {}
        ),
      };
      this.diffLineLength = data.fileLineLength - 1;
      this.#oldFileResult = undefined;
      this.#newFileResult = undefined;
      this.#diffLines = undefined;
      this.#diffListResults = undefined;
      this.#composeByFullMerge = false;
    } else if (previousPatchFiles) {
      this.#patchFiles = undefined;
      // A source instance can reapply its own legacy snapshot before building.
      // Restore its File bounds, but never replace incoming raw/plain/placeholder data.
      if (
        !data.isFullMerge &&
        data.composeByDiff &&
        data.oldFileLines &&
        data.oldFilePlainLines &&
        data.newFileLines &&
        data.newFilePlainLines &&
        previousPatchFiles.old.matchesLegacy(
          data.fileLineLength,
          data.oldFileDiffLines,
          data.oldFileLines,
          data.oldFilePlaceholderLines
        ) &&
        previousPatchFiles.new.matchesLegacy(
          data.fileLineLength,
          data.newFileDiffLines,
          data.newFileLines,
          data.newFilePlaceholderLines
        )
      ) {
        this.#oldFileResult = previousPatchFiles.old.hydrateLegacy(
          data.oldFileLines,
          data.oldFilePlainLines,
          this.#oldFileResult ?? undefined
        );
        this.#newFileResult = previousPatchFiles.new.hydrateLegacy(
          data.newFileLines,
          data.newFilePlainLines,
          this.#newFileResult ?? undefined
        );
      }
    }
    this.#hasInitRaw = data.hasInitRaw;
    this.#hasInitSyntax = data.hasInitSyntax;
    this.#hasBuildSplit = data.hasBuildSplit;
    this.#hasBuildUnified = data.hasBuildUnified;
    this.#composeByDiff = data.composeByDiff;
    this.#composeByRange = data.composeByRange;
    this.#highlighterName = data.highlighterName;
    this.#highlighterType = data.highlighterType;

    this.#oldFileLines = data.oldFileLines;
    this.#oldFileDiffLines = data.oldFileDiffLines;
    this.#oldFilePlainLines = data.oldFilePlainLines;
    this.#oldFileSyntaxLines = data.oldFileSyntaxLines;
    this.#oldFilePlaceholderLines = data.oldFilePlaceholderLines;
    this.#newFileLines = data.newFileLines;
    this.#newFileDiffLines = data.newFileDiffLines;
    this.#newFilePlainLines = data.newFilePlainLines;
    this.#newFileSyntaxLines = data.newFileSyntaxLines;
    this.#newFilePlaceholderLines = data.newFilePlaceholderLines;
    this.splitLineLength = data.splitLineLength;
    this.unifiedLineLength = data.unifiedLineLength;
    this.fileLineLength = data.fileLineLength;
    this.additionLength = data.additionLength;
    this.deletionLength = data.deletionLength;
    this.hasSomeLineCollapsed = data.hasSomeLineCollapsed;
    this.#hasExpandSplitAll = data.hasExpandSplitAll;
    this.#hasExpandUnifiedAll = data.hasExpandUnifiedAll;

    this.#splitLeftLines = data.splitLeftLines;
    this.#splitRightLines = data.splitRightLines;
    this.#splitHunksLines = data.splitHunkLines;

    this.#unifiedLines = data.unifiedLines;
    this.#unifiedHunksLines = data.unifiedHunkLines;

    this.#clearLineNumberIndex();

    // A merge replaces the line arrays wholesale, so the content at a given index
    // may change without a compose. Bump so memoized rows on a rendered instance
    // cannot keep showing stale lines.
    this.#contentVersion++;

    this.#theme = data.theme;

    // mark this instance as a merged instance
    this.#composeByMerge = true;

    this.#isCloned = true;

    if (__DEV__ && this._version_ !== data.version) {
      console.error("[@git-diff-view/core] The version of the `diffInstance` does not match. Some errors may occur.");
    }

    if (__DEV__ && !data.hasInitRaw) {
      console.error("[@git-diff-view/core] Invalid bundle data. Call `initRaw` before `mergeBundle` / `getBundle`.");
    }

    if (notifyUpdate) {
      this.notifyAll();
    }
  };

  /**
   *
   * @param start start lineNumber
   * @param end end lineNumber
   * @param side range side
   * @returns a new instance can only show the content from start to end
   */
  generateInstanceFromLineNumberRange = (start: number, end: number, side = SplitSide.new) => {
    if (start >= end) {
      if (__DEV__) {
        console.warn("[@git-diff-view/core] The end line must be greater than the start line.");
      }

      return this;
    }

    const splitStart = this.getSplitLineIndexByLineNumber(start, side);

    const splitEnd = this.getSplitLineIndexByLineNumber(end, side);

    const unifiedStart = this.getUnifiedLineIndexByLineNumber(start, side);

    const unifiedEnd = this.getUnifiedLineIndexByLineNumber(end, side);

    const l: Array<SplitLineItem> = [];
    const r: Array<SplitLineItem> = [];
    const u: Array<UnifiedLineItem> = [];

    for (let i = splitStart; i <= splitEnd; i++) {
      const _l = this.getSplitLeftLine(i);
      const _r = this.getSplitRightLine(i);

      if (!_l?.value && !_r?.value) continue;

      l.push({ ..._l, isHidden: false });
      r.push({ ..._r, isHidden: false });
    }

    for (let i = unifiedStart; i <= unifiedEnd; i++) {
      const _u = this.getUnifiedLine(i);

      if (!_u?.value) continue;

      u.push({ ..._u, isHidden: false });
    }

    const contextDiffFile = DiffFile.createInstance(
      {},
      {
        ...this._getFullBundle(),
        composeByRange: true,
        splitHunkLines: {},
        splitLeftLines: l,
        splitRightLines: r,
        splitLineLength: l.length,
        unifiedHunkLines: {},
        unifiedLines: u,
        unifiedLineLength: u.length,
      }
    );

    return contextDiffFile;
  };

  _getHighlighterName = () => this.#highlighterName || "";

  _getHighlighterType = () => this.#highlighterType || "";

  _getIsPureDiffRender = () => this.#composeByDiff;

  _getTheme = () => this.#theme;

  _getIsCloned = () => this.#isCloned;

  _addClonedInstance = (instance: DiffFile) => {
    const updateFunc = () => {
      this._notifyOthers(instance);
      // sync state from child instance trigger update
      this._mergeFullBundle(instance._getFullBundle(), false);
    };

    updateFunc.isSyncExternal = true;

    const unsubscribe = instance.subscribe(updateFunc);

    this.#clonedInstance.set(instance, unsubscribe);
  };

  _notifyOthers = (instance: DiffFile) => {
    this.#clonedInstance.forEach((_, i) => {
      if (i !== instance) {
        i.notifyAll(true);
      }
    });
  };

  _delClonedInstance = (instance: DiffFile) => {
    const unsubscribe = this.#clonedInstance.get(instance);

    unsubscribe?.();

    this.#clonedInstance.delete(instance);
  };

  _getFullBundle = (): ReturnType<DiffFile["getBundle"]> & FullBundleState => {
    const bundle = this.#patchFiles ? this.#getBundle(true) : this.getBundle();
    const patchState = this.#patchFiles
      ? { patchFiles: { old: this.#patchFiles.old.info, new: this.#patchFiles.new.info } }
      : {};
    const oldFileResult = this.#oldFileResult;
    const newFileResult = this.#newFileResult;
    const diffLines = this.#diffLines;
    const diffListResults = this.#diffListResults;

    return {
      ...bundle,
      ...patchState,
      oldFileResult,
      newFileResult,
      diffLines,
      diffListResults,
      // get current instance is a fullMerge instance or not
      isFullMerge: this.#composeByMerge ? this.#composeByFullMerge : true,
    };
  };

  _mergeFullBundle = (data: ReturnType<DiffFile["_getFullBundle"]>, notifyUpdate = true) => {
    this.mergeBundle(data, !data.patchFiles && notifyUpdate);
    try {
      this.#oldFileResult = data.oldFileResult
        ? (this.#patchFiles?.old.createSyntaxFile(data.oldFileResult) ?? File.createInstance(data.oldFileResult))
        : null;

      this.#newFileResult = data.newFileResult
        ? (this.#patchFiles?.new.createSyntaxFile(data.newFileResult) ?? File.createInstance(data.newFileResult))
        : null;

      this.#diffLines = data.diffLines;

      this.#diffListResults = data.diffListResults;

      this.#composeByFullMerge = data.isFullMerge;
    } catch {
      void 0;
    }
    if (data.patchFiles && notifyUpdate) this.notifyAll();
  };

  _getAllListener = () => {
    return this.#listeners;
  };

  _destroy = () => {
    this.clearId();
    this.#listeners.clear();
    this.#clonedInstance.forEach((v) => v());
    this.#clonedInstance.clear();
  };

  clear = () => {
    this._destroy();
    this.#oldFileResult = undefined;
    this.#newFileResult = undefined;
    this.#patchFiles = undefined;
    this.#diffLines = undefined;
    this.#diffListResults = undefined;
    this.#newFileDiffLines = undefined;
    this.#oldFileDiffLines = undefined;
    this.#newFileLines = undefined;
    this.#oldFileLines = undefined;
    this.#newFileSyntaxLines = undefined;
    this.#oldFileSyntaxLines = undefined;
    this.#splitHunksLines = undefined;
    this.#splitLeftLines = [];
    this.#splitRightLines = [];
    this.#unifiedHunksLines = undefined;
    this.#unifiedLines = [];
    this.#clearLineNumberIndex();
    this.#theme = "light";
  };
}

if (__DEV__) {
  Object.defineProperty(DiffFile.prototype, "__full_bundle__", {
    get: function (this: DiffFile) {
      return this._getFullBundle();
    },
  });
}
