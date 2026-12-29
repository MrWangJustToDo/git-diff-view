import { generateDiffFile } from "@git-diff-view/file";
import { DiffView } from "@git-diff-view/react";
import { useMantineColorScheme } from "@mantine/core";
import { useState } from "react";

import { useDiffHighlighter } from "../../hooks/useDiffHighlighter";

/**
 * Performance section: numbers the visitor can reproduce.
 *
 * Times two model-building stages in the browser. Highlighting and rendering happen afterward.
 */

const LINE_COUNT = 5000;

/** Deterministic generator so every visitor times the same input. */
const buildCorpus = (count: number) => {
  const oldLines: string[] = [];
  const newLines: string[] = [];

  for (let i = 0; i < count; i += 1) {
    const base = `export const value${i} = compute(${i}, "row-${i}");`;
    oldLines.push(base);
    // Every 17th line changes: a realistic sprinkle of edits rather than a full rewrite.
    newLines.push(i % 17 === 0 ? `export const value${i} = compute(${i + 1}, "row-${i}", { cache: true });` : base);
  }

  return { oldText: oldLines.join("\n"), newText: newLines.join("\n") };
};

export const PerfSection = () => {
  const { colorScheme } = useMantineColorScheme();
  const shiki = useDiffHighlighter();

  const [result, setResult] = useState<{ parse: number; retoggle: number }>();
  const [running, setRunning] = useState(false);
  const [file, setFile] = useState<ReturnType<typeof generateDiffFile>>();

  const run = () => {
    setRunning(true);
    setResult(undefined);
    setFile(undefined);

    // Yield one frame so the button's own paint does not land inside the measurement.
    requestAnimationFrame(() => {
      const { oldText, newText } = buildCorpus(LINE_COUNT);

      const parseStart = performance.now();
      const diffFile = generateDiffFile("bench.ts", oldText, "bench.ts", newText, "typescript", "typescript");
      diffFile.initRaw();
      const parseEnd = performance.now();

      // Build split rows from the parsed model, without measuring highlighting or DOM rendering.
      const toggleStart = performance.now();
      diffFile.buildSplitDiffLines();
      const toggleEnd = performance.now();

      setFile(diffFile);
      setRunning(false);
      setResult({
        parse: Math.round(parseEnd - parseStart),
        retoggle: Math.round(toggleEnd - toggleStart),
      });
    });
  };

  return (
    <section className="lp-band border-b border-solid border-[var(--line-soft)]">
      <div className="mx-auto w-full max-w-[1440px] px-6 py-14 md:px-10 md:py-20">
        <div className={file ? "grid gap-8 lg:grid-cols-2 lg:gap-14" : "max-w-2xl"}>
          <div>
            <p className="lp-eyebrow">Performance</p>
            <h2 className="lp-title mt-2 text-[1.6rem]">Measure diff model construction</h2>
            <p className="lp-lead mt-4 max-w-[50ch] text-[13.5px]">
              Time diff generation and split-row construction on a fixed sample. Syntax highlighting and browser
              rendering are not included in the timings.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={run}
                disabled={running}
                className="rounded-md bg-[var(--accent)] px-3.5 py-2 text-[12.5px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {running ? "Measuring…" : `Measure ${LINE_COUNT.toLocaleString()} lines`}
              </button>
              <a className="text-sm font-semibold text-[var(--accent)] hover:underline" href="?type=worker">
                Try the Web Worker example
              </a>
            </div>

            <dl className="mt-7 grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-solid border-[var(--line)] bg-[var(--line)]">
              {[
                { term: "lines", value: LINE_COUNT.toLocaleString() },
                { term: "Generate + initialize", value: result ? `${result.parse} ms` : "—" },
                { term: "Build split rows", value: result ? `${result.retoggle} ms` : "—" },
              ].map((item) => (
                <div key={item.term} className="bg-[var(--surface)] px-3 py-2.5">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-faint)]">
                    {item.term}
                  </dt>
                  <dd className="mt-1 text-[15px] font-semibold tabular-nums text-[var(--ink)]">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          {file && (
            <div className="lp-card min-w-0 overflow-hidden">
              <div className="h-[320px] overflow-auto">
                <DiffView
                  diffFile={file}
                  diffViewTheme={colorScheme === "light" ? "light" : "dark"}
                  diffViewHighlight
                  diffViewFontSize={11.5}
                  registerHighlighter={shiki}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
