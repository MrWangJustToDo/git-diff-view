import { useState } from "react";

import { useCodeTokens } from "../../hooks/useCodeTokens";

import type { BundledLanguage } from "@git-diff-view/shiki";

/**
 * Six runtimes, one diff file.
 *
 * The point of the section is that the *parsed model* is portable: the same `DiffFile` instance is
 * handed to whichever wrapper the app already uses, so parsing happens once no matter how many
 * frameworks render it. Each tab shows the whole integration — if a runtime needed more code than
 * this it would not belong on the homepage.
 */

type RuntimeKey = "react" | "vue" | "solid" | "svelte" | "lynx" | "ink";

type Runtime = {
  key: RuntimeKey;
  label: string;
  pkg: string;
  lang: BundledLanguage;
  note: string;
  /** One sentence about what this snippet is actually doing, shown beside it. */
  reading: string;
};

const runtimes: Runtime[] = [
  {
    key: "react",
    label: "React",
    pkg: "@git-diff-view/react",
    lang: "tsx",
    note: "The instance is built outside render, so a parent re-render never re-parses.",
    reading: "`createInstance` + `initRaw` build the row model; the component only paints it.",
  },
  {
    key: "vue",
    label: "Vue",
    pkg: "@git-diff-view/vue",
    lang: "vue",
    note: "Script setup with the file behind a `computed`, so Vue never re-runs the parse.",
    reading: "Props pass straight through — no adapter, no plugin, no Vite config.",
  },
  {
    key: "solid",
    label: "Solid",
    pkg: "@git-diff-view/solid",
    lang: "tsx",
    note: "Fine-grained reactivity: switching split ⇄ unified updates rows, not the parse.",
    reading: "Same props object as React, read through a signal instead of a snapshot.",
  },
  {
    key: "svelte",
    label: "Svelte",
    pkg: "@git-diff-view/svelte",
    lang: "svelte",
    note: "The wrapper clones the file once and merges bundle updates instead of re-parsing.",
    reading: "One import line in the style tag is the entire setup cost.",
  },
  {
    key: "lynx",
    label: "Lynx",
    pkg: "@git-diff-view/lynx",
    lang: "tsx",
    note: "Same component shape on the Lynx runtime, for native-feeling mobile targets.",
    reading: "No DOM assumptions in the core, so the renderer is the only thing that changes.",
  },
  {
    key: "ink",
    label: "Ink",
    pkg: "@git-diff-view/cli",
    lang: "tsx",
    note: "Terminal output: the same model, drawn into an Ink scroll region instead of the DOM.",
    reading: "The renderer swaps the output surface; parsing and diffing stay shared.",
  },
];

const snippets: Record<RuntimeKey, string> = {
  react: `import { DiffFile, DiffView } from "@git-diff-view/react";

const diffFile = DiffFile.createInstance({
  oldFile: { fileName: "a.ts", content: oldText },
  newFile: { fileName: "b.ts", content: newText },
});
diffFile.initRaw();

export const App = () => (
  <DiffView diffFile={diffFile} diffViewMode="split" diffViewHighlight />
);`,
  vue: `<script setup lang="ts">
import { DiffFile, DiffView } from "@git-diff-view/vue";
import { computed } from "vue";

const diffFile = DiffFile.createInstance({
  oldFile: { fileName: "a.ts", content: oldText },
  newFile: { fileName: "b.ts", content: newText },
});
diffFile.initRaw();

const file = computed(() => diffFile);
</script>

<template>
  <DiffView :diff-file="file" diff-view-mode="split" diff-view-highlight />
</template>`,
  solid: `import { DiffFile, DiffView } from "@git-diff-view/solid";

const diffFile = DiffFile.createInstance({
  oldFile: { fileName: "a.ts", content: oldText },
  newFile: { fileName: "b.ts", content: newText },
});
diffFile.initRaw();

export const App = () => (
  <DiffView diffFile={diffFile} diffViewMode="split" diffViewHighlight />
);`,
  svelte: `<script lang="ts">
  import { DiffFile, DiffView } from "@git-diff-view/svelte";

  const diffFile = DiffFile.createInstance({
    oldFile: { fileName: "a.ts", content: oldText },
    newFile: { fileName: "b.ts", content: newText },
  });
  diffFile.initRaw();
</script>

<DiffView {diffFile} diffViewMode="split" diffViewHighlight />`,
  lynx: `import { DiffFile, DiffView } from "@git-diff-view/lynx";

const diffFile = DiffFile.createInstance({
  oldFile: { fileName: "a.ts", content: oldText },
  newFile: { fileName: "b.ts", content: newText },
});
diffFile.initRaw();

export const App = () => (
  <DiffView diffFile={diffFile} diffViewMode="split" diffViewHighlight />
);`,
  ink: `import { DiffFile } from "@git-diff-view/core";
import { render } from "ink";
import { CodeView } from "@git-diff-view/cli";

const diffFile = DiffFile.createInstance({
  oldFile: { fileName: "a.ts", content: oldText },
  newFile: { fileName: "b.ts", content: newText },
});
diffFile.initRaw();

render(<CodeView diffFile={diffFile} mode="split" />);`,
};

/**
 * Renders a snippet with shiki tokens, falling back to plain text until the highlighter resolves.
 * The line count never changes between the two states, so switching tabs does not jump.
 */
const CodeBlock = ({ code, lang }: { code: string; lang: BundledLanguage }) => {
  const tokens = useCodeTokens(code, lang);
  const lines = code.split("\n");

  return (
    <pre className="overflow-x-auto px-4 py-4 font-mono text-[11.5px] leading-[1.65] text-[var(--ink)]">
      <code>
        {lines.map((line, index) => (
          <span key={index} className="flex">
            <span className="mr-3 w-4 shrink-0 select-none text-right text-[var(--ink-faint)] opacity-60">
              {index + 1}
            </span>
            <span className="whitespace-pre">
              {tokens?.[index]
                ? tokens[index].map((token, tokenIndex) => (
                    <span
                      key={tokenIndex}
                      style={{
                        color: token.color,
                        fontStyle: token.italic ? "italic" : undefined,
                      }}
                    >
                      {token.content}
                    </span>
                  ))
                : line || " "}
            </span>
          </span>
        ))}
      </code>
    </pre>
  );
};

export const RuntimeTabs = () => {
  const [active, setActive] = useState<RuntimeKey>("react");

  const current = runtimes.find((runtime) => runtime.key === active) ?? runtimes[0];

  return (
    <section className="lp-band border-b border-solid border-[var(--line-soft)]">
      <div className="mx-auto w-full max-w-[1440px] px-6 py-14 md:px-10 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="lp-eyebrow">One file, six runtimes</p>
            <h2 className="lp-title mt-2 text-[1.6rem]">Parsed once, rendered anywhere</h2>
          </div>
          <p className="lp-lead max-w-[44ch] text-[13.5px]">
            Every tab is the complete integration for that framework. The diff file is the same object in all six.
          </p>
        </div>

        <div className="lp-card mt-8 overflow-hidden">
          <div className="flex flex-wrap items-center gap-1 border-b border-solid border-[var(--line-soft)] px-2 py-2">
            {runtimes.map((runtime) => (
              <button
                key={runtime.key}
                type="button"
                onClick={() => setActive(runtime.key)}
                className={`rounded-md px-2.5 py-1 font-mono text-[11.5px] transition-colors ${
                  active === runtime.key
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "text-[var(--ink-faint)] hover:text-[var(--ink)]"
                }`}
              >
                {runtime.label}
              </button>
            ))}

            <code className="ml-auto hidden shrink-0 font-mono text-[11px] text-[var(--ink-faint)] sm:block">
              {current.pkg}
            </code>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_210px]">
            <CodeBlock code={snippets[active]} lang={current.lang} />

            <aside className="border-t border-solid border-[var(--line-soft)] px-4 py-4 lg:border-l lg:border-t-0">
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--ink-faint)]">runtime</div>
              <p className="mt-2 text-[13px] font-medium text-[var(--ink)]">{current.label}</p>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--ink-soft)]">{current.note}</p>

              <div className="mt-4 border-t border-solid border-[var(--line-soft)] pt-3">
                <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--ink-faint)]">
                  what it does
                </div>
                <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--ink-soft)]">{current.reading}</p>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </section>
  );
};
