import { CopyButton } from "@mantine/core";
import { IconCheck, IconCopy } from "@tabler/icons-react";
import { useState } from "react";

import { useCodeTokens } from "../../hooks/useCodeTokens";

import { EditableExample } from "./QuickStartSection";

import type { BundledLanguage } from "@git-diff-view/shiki";

type RuntimeKey = "react" | "vue" | "solid" | "svelte" | "lynx" | "ink";

const runtimes = [
  { key: "react", label: "React", lang: "tsx", packageName: "react" },
  { key: "vue", label: "Vue", lang: "vue", packageName: "vue" },
  { key: "solid", label: "Solid", lang: "tsx", packageName: "solid" },
  { key: "svelte", label: "Svelte", lang: "svelte", packageName: "svelte" },
  { key: "lynx", label: "Lynx", lang: "tsx", packageName: "lynx" },
  { key: "ink", label: "Ink", lang: "tsx", packageName: "cli" },
] as const;

// Every example uses the same patch. Only the renderer setup changes.
const sampleData = `const data = {
  oldFile: { fileName: "example.ts", content: "const value = 1;\\n" },
  newFile: { fileName: "example.ts", content: "const value = 2;\\n" },
  hunks: ["@@ -1 +1 @@\\n-const value = 1;\\n+const value = 2;\\n"],
};`;

const browserSnippet = (pkg: string) => `import { DiffModeEnum, DiffView } from "${pkg}";
import "${pkg}/styles/diff-view.css";

${sampleData}

export const App = () => (
  <DiffView data={data} diffViewMode={DiffModeEnum.Split} diffViewHighlight />
);`;

const snippets: Record<RuntimeKey, string> = {
  react: browserSnippet("@git-diff-view/react"),
  vue: `<script setup lang="ts">
import { DiffModeEnum, DiffView } from "@git-diff-view/vue";
import "@git-diff-view/vue/styles/diff-view.css";

${sampleData}
</script>

<template>
  <DiffView :data="data" :diff-view-mode="DiffModeEnum.Split" diff-view-highlight />
</template>`,
  solid: browserSnippet("@git-diff-view/solid"),
  svelte: `<script lang="ts">
  import { DiffModeEnum, DiffView } from "@git-diff-view/svelte";
  import "@git-diff-view/svelte/styles/diff-view.css";

${sampleData
  .split("\n")
  .map((line) => `  ${line}`)
  .join("\n")}
</script>

<DiffView {data} diffViewMode={DiffModeEnum.Split} diffViewHighlight />`,
  lynx: browserSnippet("@git-diff-view/lynx"),
  ink: `import { DiffModeEnum, DiffView } from "@git-diff-view/cli";
import { render } from "ink";

${sampleData}

render(<DiffView data={data} diffViewMode={DiffModeEnum.Split} diffViewHighlight />);`,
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
  const [showEditor, setShowEditor] = useState(false);
  const editable = active === "react" || active === "vue" || (active === "ink" && __MY_REACT__);

  const current = runtimes.find((runtime) => runtime.key === active) ?? runtimes[0];

  const command = `npm install @git-diff-view/${current.packageName}${active === "ink" ? " ink" : ""}`;

  return (
    <section
      id="get-started"
      className="lp-band lp-anchor border-y border-solid border-[var(--line-soft)]"
      aria-labelledby="get-started-title"
    >
      <div className="mx-auto w-full max-w-[1440px] px-5 py-14 md:px-10 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="lp-eyebrow">Get started</p>
            <h2 id="get-started-title" className="lp-title lp-landing-heading mt-2">
              Add a diff to your app
            </h2>
          </div>
          <p className="lp-lead max-w-[44ch] text-[13.5px]">
            Pass a patch as <code>data</code>, or use <code>diffFile</code> when you already have a parsed model.
          </p>
        </div>

        <div className="lp-card mt-8 overflow-hidden">
          <div
            className="flex flex-wrap items-center gap-1 border-b border-solid border-[var(--line-soft)] px-3 py-2"
            role="group"
            aria-label="Choose a renderer"
          >
            {runtimes.map((runtime) => (
              <button
                key={runtime.key}
                type="button"
                aria-pressed={active === runtime.key}
                onClick={() => {
                  setActive(runtime.key);
                  setShowEditor(false);
                }}
                className={`rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                  active === runtime.key
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "text-[var(--ink-soft)] hover:text-[var(--ink)]"
                }`}
              >
                {runtime.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-solid border-[var(--line-soft)] bg-[var(--canvas-soft)] px-4 py-2 text-[13px]">
            <code className="min-w-0 break-words">{command}</code>
            <CopyButton value={command} key={active}>
              {({ copied, copy }) => (
                <button
                  type="button"
                  onClick={copy}
                  className="inline-flex items-center gap-1.5 rounded border border-solid border-[var(--line)] px-2.5 py-1.5 text-[12px] font-medium"
                >
                  {copied ? <IconCheck size={14} aria-hidden="true" /> : <IconCopy size={14} aria-hidden="true" />}
                  {copied ? "Copied" : "Copy command"}
                </button>
              )}
            </CopyButton>
          </div>
          <CodeBlock code={snippets[active]} lang={current.lang} />
          {editable && (
            <div className="border-t border-solid border-[var(--line-soft)]">
              <div className="px-4 py-3">
                <button
                  type="button"
                  className="text-sm font-semibold text-[var(--accent)] hover:underline"
                  aria-expanded={showEditor}
                  onClick={() => setShowEditor(!showEditor)}
                >
                  {showEditor ? "Hide editable example" : "Open editable example"}
                </button>
              </div>
              {showEditor && <EditableExample runtime={active} />}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
