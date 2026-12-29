import { highlighter } from "@git-diff-view/lowlight";

import { Cache } from "./cache";
import { getEnableBuildTemplate, getPlainLineTemplate, getSyntaxLineTemplate, processTransformForFile } from "./parse";

import type { DiffAST, DiffHighlighter, DiffHighlighterLang, SyntaxLine } from "@git-diff-view/lowlight";

const map = new Cache<string, File>();

const devKey = "@git-diff-cache";

map.setMaxLength(50);

map.name = "@git-diff-view/core";

if (__DEV__ && typeof globalThis !== "undefined") {
  if (Array.isArray(globalThis[devKey])) {
    globalThis[devKey] = globalThis[devKey].filter((i) => i !== map);

    if (globalThis[devKey].length > 0) {
      console.warn(
        "[@git-diff-view/core] Multiple instances of @git-diff-view/core detected in the current environment."
      );
    }

    globalThis[devKey].push(map);
  } else {
    globalThis[devKey] = [map];
  }
}

type SyntaxLineWithTemplate = SyntaxLine & {
  template?: string;
};

interface PreparedFileSource {
  raw: string;
  getRawLine?: (lineNumber: number) => string | undefined;
}

const isPreparedFileSource = (raw: string | PreparedFileSource): raw is PreparedFileSource =>
  raw !== null && typeof raw === "object";

const idSet = new Set<string>();

export class File {
  #id = "";

  ast?: DiffAST;

  theme?: "light" | "dark";

  rawFile: Record<number, string> = {};

  hasDoRaw: boolean = false;

  rawLength?: number;

  syntaxFile: Record<number | string, SyntaxLineWithTemplate> = {};

  plainFile: Record<number | string, { value: string; template?: string }> = {};

  hasDoSyntax: boolean = false;

  syntaxLength?: number;

  highlighterName?: DiffHighlighter["name"];

  highlighterType?: DiffHighlighter["type"];

  maxLineNumber: number = 0;

  raw: string;

  #getRawLine?: PreparedFileSource["getRawLine"];

  static createInstance(data: File) {
    return restoreFile(new File(data?.raw, data?.lang, data?.fileName), data);
  }

  constructor(row: string, lang: DiffHighlighterLang, fileName?: string);
  constructor(row: string, lang: string, fileName?: string);
  /** @internal */
  constructor(source: PreparedFileSource, lang: string, fileName?: string);
  constructor(
    raw: string | PreparedFileSource,
    readonly lang: DiffHighlighterLang | string,
    readonly fileName?: string
  ) {
    const prepared = isPreparedFileSource(raw);
    this.raw = prepared ? raw.raw : processTransformForFile(raw);
    if (prepared) this.#getRawLine = raw.getRawLine;

    Object.defineProperty(this, "__v_skip", { value: true });

    this.initId();
  }

  initId() {
    let id = "-file--" + Math.random().toString().slice(2);

    while (idSet.has(id)) {
      id = "-file--" + Math.random().toString().slice(2);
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

  doSyntax({
    registerHighlighter,
    theme,
  }: {
    registerHighlighter?: Omit<DiffHighlighter, "getHighlighterEngine">;
    theme?: "light" | "dark";
  }) {
    if (!this.raw) return;

    const finalHighlighter = registerHighlighter || highlighter;

    if (this.rawLength && this.rawLength > finalHighlighter.maxLineToIgnoreSyntax) {
      if (__DEV__) {
        console.warn(
          `[@git-diff-view/core] Ignoring syntax highlighting for the current file as the raw length exceeds the threshold: ${this.rawLength}`
        );
      }
      return;
    }

    // check current lang is support or not
    // if it's a unsupported lang, fallback to use lowlightHighlighter
    let supportEngin = finalHighlighter;

    try {
      if (!finalHighlighter.hasRegisteredCurrentLang(this.lang)) {
        supportEngin = highlighter;
      }
    } catch {
      supportEngin = highlighter;
    }

    if (
      this.hasDoSyntax &&
      supportEngin.name === this.highlighterName &&
      supportEngin.type === this.highlighterType &&
      (this.theme === theme || supportEngin.type === "class")
    )
      return;

    this.ast = supportEngin.getAST(this.raw, this.fileName, this.lang, theme);

    this.theme = theme;

    if (!this.ast) return;

    const { syntaxFileObject, syntaxFileLineNumber } = supportEngin.processAST(this.ast);

    if (getEnableBuildTemplate()) {
      Object.values(syntaxFileObject).forEach((line: SyntaxLineWithTemplate) => {
        line.template = getSyntaxLineTemplate(line);
      });
    }

    this.syntaxFile = syntaxFileObject;

    this.syntaxLength = syntaxFileLineNumber;

    this.highlighterName = supportEngin.name;

    this.highlighterType = supportEngin.type;

    if (__DEV__) {
      this.#doCheck();
    }

    this.hasDoSyntax = true;
  }

  doRaw() {
    if (!this.raw || this.hasDoRaw) return;

    const rawString = this.raw;

    const rawArray = rawString.split("\n");

    this.rawLength = rawArray.length;

    this.maxLineNumber = rawArray.length;

    this.rawFile = {};

    this.plainFile = {};

    const buildTemplate = getEnableBuildTemplate();

    for (let i = 0; i < rawArray.length; i++) {
      this.rawFile[i + 1] = i < rawArray.length - 1 ? rawArray[i] + "\n" : rawArray[i];
      this.plainFile[i + 1] = {
        value: this.rawFile[i + 1],
        template: buildTemplate ? getPlainLineTemplate(this.rawFile[i + 1]) : undefined,
      };
    }

    this.hasDoRaw = true;
  }

  #doCheck() {
    if (this.rawLength && this.syntaxLength) {
      if (this.rawLength !== this.syntaxLength) {
        console.warn("[@git-diff-view/core] The `rawLength` does not match the `syntaxLength`.");
      }
      Object.values(this.syntaxFile).forEach(({ value, lineNumber }) => {
        const rawLine = this.#getRawLine ? this.#getRawLine(lineNumber) : this.rawFile[lineNumber];
        if (value !== rawLine) {
          console.warn(
            "[@git-diff-view/core] Content mismatch detected at line " +
              lineNumber +
              ": " +
              value +
              " !== " +
              rawLine +
              "."
          );
        }
      });
    }
  }
}

const restoreFile = (file: File, data: File) => {
  file.ast = data?.ast;
  file.theme = data?.theme;
  file.rawFile = data?.rawFile || {};
  file.plainFile = data?.plainFile || {};
  file.hasDoRaw = data?.hasDoRaw;
  file.rawLength = data?.rawLength;
  file.syntaxFile = data?.syntaxFile || {};
  file.hasDoSyntax = data?.hasDoSyntax;
  file.syntaxLength = data?.syntaxLength;
  file.highlighterName = data?.highlighterName;
  file.highlighterType = data?.highlighterType;
  file.maxLineNumber = data?.maxLineNumber;
  return file;
};

export const createPreparedFile = (source: PreparedFileSource, lang: string, fileName: string, state?: File) => {
  const file = new File(source, lang, fileName);
  return state ? restoreFile(file, state) : file;
};

// TODO add highlight engine key to cache key
export function getFile(
  raw: string,
  lang: DiffHighlighterLang,
  theme: "light" | "dark",
  fileName?: string,
  uuid?: string
): File;
export function getFile(raw: string, lang: string, theme: "light" | "dark", fileName?: string, uuid?: string): File;
export function getFile(
  raw: string,
  lang: DiffHighlighterLang | string,
  theme: "light" | "dark",
  fileName?: string,
  uuid?: string
) {
  let key = raw + "--" + __VERSION__ + "--" + theme + "--" + lang;

  if (uuid) {
    key = uuid + "--" + __VERSION__ + "--" + theme + "--" + lang;
  }

  let otherThemeKey = raw + "--" + __VERSION__ + "--" + (theme === "light" ? "dark" : "light") + "--" + lang;

  if (uuid) {
    otherThemeKey = uuid + "--" + __VERSION__ + "--" + (theme === "light" ? "dark" : "light") + "--" + lang;
  }

  if (map.has(key)) return map.get(key);

  if (map.has(otherThemeKey)) {
    const cacheFile = map.get(otherThemeKey);
    // 基于className的ast不需要重新生成
    if (cacheFile?.highlighterType === "class") {
      return cacheFile;
    }
  }

  const file = new File(raw, lang, fileName);

  map.set(key, file);

  return file;
}

export const _cacheMap = map;

export const disableCache = () => map.setMaxLength(0);
