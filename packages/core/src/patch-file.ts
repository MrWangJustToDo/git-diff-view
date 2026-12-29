import { highlighter } from "@git-diff-view/lowlight";

import { createPreparedFile } from "./file";
import { getEnableBuildTemplate, getPlainLineTemplate, isTransformEnabled } from "./parse";

import type { File } from "./file";
import type { DiffHighlighter } from "@git-diff-view/lowlight";

export interface PatchFileInfo {
  fileName: string;
  lang: string;
  buildTemplate: boolean;
}

// The sparse maps contain only body lines. The synthetic gaps still behave like
// empty LF-terminated lines, and the final split("\n") entry is an empty string.
export class PatchFile {
  #lineNumbers: number[];

  #content?: string;

  constructor(
    readonly info: PatchFileInfo,
    readonly length: number,
    readonly rawLines: File["rawFile"],
    readonly plainLines: File["plainFile"]
  ) {
    this.#lineNumbers = Object.keys(rawLines).map(Number);
    this.#lineNumbers.sort((a, b) => a - b);
  }

  rawLine(lineNumber: number) {
    if (lineNumber < 1 || lineNumber > this.length || !Number.isInteger(lineNumber)) return;
    return this.rawLines[lineNumber] ?? (lineNumber === this.length ? "" : "\n");
  }

  plainLine(lineNumber: number) {
    const value = this.rawLine(lineNumber);
    if (value === undefined) return;
    return this.plainLines[lineNumber] ?? this.#makePlainLine(value);
  }

  // First known line at or after the cursor; the final split entry is a sentinel.
  nextLine(lineNumber: number) {
    let lo = 0;
    let hi = this.#lineNumbers.length;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (this.#lineNumbers[mid] < lineNumber) lo = mid + 1;
      else hi = mid;
    }
    return this.#lineNumbers[lo] ?? this.length;
  }

  content() {
    if (this.#content !== undefined) return this.#content;
    const parts: string[] = [];
    let next = 1;
    for (const lineNumber of this.#lineNumbers) {
      parts.push("\n".repeat(lineNumber - next), this.rawLines[lineNumber]);
      next = lineNumber + 1;
    }
    parts.push("\n".repeat(this.length - next));
    this.#content = parts.join("");
    return this.#content;
  }

  // A legacy snapshot can be applied back to its source without losing the raw
  // state needed to finish building. Verify the body, not object identity: the
  // snapshot may have been round-tripped through JSON.
  matchesLegacy(
    length: number,
    diffLines?: Record<string, unknown>,
    rawLines?: File["rawFile"],
    placeholderLines?: Record<string, boolean>
  ) {
    return (
      length === this.length &&
      rawLines?.[length] === "" &&
      placeholderLines !== undefined &&
      Object.keys(diffLines || {}).length === this.#lineNumbers.length &&
      this.#lineNumbers.every(
        (line) => diffLines?.[line] && !placeholderLines[line] && rawLines[line] === this.rawLines[line]
      )
    );
  }

  createSyntaxFile(state?: File) {
    const file = createPreparedFile(
      { raw: this.content(), getRawLine: (lineNumber) => this.rawLine(lineNumber) },
      this.info.lang,
      this.info.fileName,
      state
    );
    file.rawLength = this.length;
    file.maxLineNumber = this.length;
    return file;
  }

  hydrateLegacy(rawLines: File["rawFile"], plainLines: File["plainFile"], state?: File) {
    // Use the incoming dense maps, including any caller-provided templates.
    const raw = Object.values(rawLines).join("");
    const file = createPreparedFile(
      { raw },
      this.info.lang,
      this.info.fileName,
      state?.raw === raw ? state : undefined
    );
    file.rawLength = this.length;
    file.maxLineNumber = this.length;
    file.rawFile = rawLines;
    file.plainFile = plainLines;
    file.hasDoRaw = true;
    return file;
  }

  // Only explicit calls to the legacy bundle API need to enumerate the gaps.
  denseBundle() {
    const rawLines = { ...this.rawLines };
    const plainLines = { ...this.plainLines };
    const placeholderLines: Record<string, boolean> = {};
    for (let i = 1; i < this.length; i++) {
      if (rawLines[i] !== undefined) continue;
      rawLines[i] = "\n";
      plainLines[i] = this.#makePlainLine("\n");
      placeholderLines[i] = true;
    }
    rawLines[this.length] = "";
    plainLines[this.length] = this.#makePlainLine("");
    return { rawLines, plainLines, placeholderLines };
  }

  #makePlainLine(value: string) {
    // The sparse path is selected only when no transform is registered at initRaw.
    // The original default plain template is empty for both blank line forms.
    return { value, template: this.info.buildTemplate ? "" : undefined };
  }
}

export interface PatchFiles {
  old: PatchFile;
  new: PatchFile;
}

export const shouldHighlightPatch = (length: number, engine?: Omit<DiffHighlighter, "getHighlighterEngine">) =>
  !(length > (engine || highlighter).maxLineToIgnoreSyntax);

export const skipPatchGap = (
  patchFiles: PatchFiles,
  oldLine: number,
  newLine: number
): [number, number] | undefined => {
  const { old, new: next } = patchFiles;
  if (oldLine < old.length && newLine < next.length) {
    const count = Math.min(old.nextLine(oldLine) - oldLine, next.nextLine(newLine) - newLine);
    return [oldLine + count, newLine + count];
  }
  if (oldLine < old.length) return [old.nextLine(oldLine), newLine];
  if (newLine < next.length) return [oldLine, next.nextLine(newLine)];
};

interface PatchSideInput {
  lines?: Record<string, { text: string; noTrailingNewLine: boolean }>;
  fileName: string;
  lang: string;
}

// undefined: use the legacy composer; null: both synthetic files are identical.
export const composePatchFiles = (lastLine: number, oldInput: PatchSideInput, newInput: PatchSideInput) => {
  const length = lastLine + 1;
  if (!lastLine || !Number.isSafeInteger(length) || isTransformEnabled()) return;

  const buildTemplate = getEnableBuildTemplate();
  const makePatchFile = ({ lines = {}, fileName, lang }: PatchSideInput) => {
    const rawLines: File["rawFile"] = {};
    const plainLines: File["plainFile"] = {};
    for (const key of Object.keys(lines)) {
      const lineNumber = Number(key);
      const value = lines[key].text;
      // Concatenating a non-terminated body line can shift subsequent source line numbers.
      if (lineNumber < 1 || value.indexOf("\n") !== value.length - 1 || !value.endsWith("\n")) return;
      rawLines[lineNumber] = value;
      plainLines[lineNumber] = { value, template: buildTemplate ? getPlainLineTemplate(value) : undefined };
    }
    return new PatchFile({ fileName, lang, buildTemplate }, length, rawLines, plainLines);
  };
  const oldFile = makePatchFile(oldInput);
  const newFile = makePatchFile(newInput);
  if (!oldFile || !newFile) return;

  const oldDiff = oldInput.lines || {};
  const newDiff = newInput.lines || {};
  const differs =
    Object.keys(oldDiff).some(
      (key) =>
        oldDiff[key].text !== (newDiff[key]?.text ?? "\n") ||
        (newDiff[key] && oldDiff[key].noTrailingNewLine !== newDiff[key].noTrailingNewLine)
    ) || Object.keys(newDiff).some((key) => !oldDiff[key] && newDiff[key].text !== "\n");
  return differs ? { old: oldFile, new: newFile } : null;
};

export const installPatchContent = <T extends object>(target: T, key: keyof T, getContent: () => string) => {
  Object.defineProperty(target, key, {
    configurable: true,
    enumerable: true,
    get: getContent,
    set(content: string) {
      Object.defineProperty(target, key, { configurable: true, enumerable: true, writable: true, value: content });
    },
  });
};
