import { getDiffViewHighlighter } from "@git-diff-view/shiki";
import { useMantineColorScheme } from "@mantine/core";
import { useEffect, useMemo, useState } from "react";

import type { BundledLanguage, DiffHighlighter } from "@git-diff-view/shiki";

/**
 * Tokenise a code snippet with the same shiki grammar the diff view already loaded.
 *
 * `useDiffHighlighter` strips `getHighlighterEngine` from its return type (it is an internal field),
 * so this hook asks `getDiffViewHighlighter` directly and keeps the full engine handle. It reuses
 * that one engine rather than spinning up a second shiki instance.
 *
 * Returns `undefined` until the engine resolves; callers fall back to plain text, so a snippet is
 * never blank and never half-coloured.
 */

export type CodeToken = { content: string; color?: string; italic?: boolean };

export const useCodeTokens = (code: string, lang: BundledLanguage): CodeToken[][] | undefined => {
  const { colorScheme } = useMantineColorScheme();
  const [highlighter, setHighlighter] = useState<DiffHighlighter>();

  const theme = colorScheme === "light" ? "github-light" : "github-dark";

  useEffect(() => {
    let alive = true;

    getDiffViewHighlighter().then((loaded) => {
      if (alive) setHighlighter(loaded);
    });

    return () => {
      alive = false;
    };
  }, []);

  return useMemo(() => {
    const engine = highlighter?.getHighlighterEngine?.();

    if (!engine || typeof engine.codeToTokens !== "function") return;

    // A runtime module format we have no grammar for (svelte, astro, …) still tokenises well
    // enough as tsx: the script block is the part that carries the meaning.
    const grammar = engine.getLoadedLanguages().includes(lang) ? lang : ("tsx" as BundledLanguage);

    try {
      const { tokens } = engine.codeToTokens(code, { lang: grammar, theme });

      return tokens.map((line) =>
        line.map((token) => ({
          content: token.content,
          color: token.color,
          // FontStyle is a bit flag: 1 = italic. Masking keeps bold+italic working too.
          italic: typeof token.fontStyle === "number" && (token.fontStyle & 1) !== 0,
        }))
      );
    } catch {
      // An unknown grammar should degrade to plain text, not break the section.
      return;
    }
  }, [highlighter, code, lang, theme]);
};
