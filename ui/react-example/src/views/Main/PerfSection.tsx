import { generateDiffFile } from "@git-diff-view/file";
import { DiffView } from "@git-diff-view/react";
import { useMantineColorScheme } from "@mantine/core";
import { useState } from "react";

import { useDiffHighlighter } from "../../hooks/useDiffHighlighter";

/**
 * Performance section: numbers the visitor can reproduce.
 *
 * Nothing here is a marketing figure. The line count and the parse+highlight timings are measured in
 * the browser at click time, so the "render 5,000 lines" button reports whatever this machine does
 * rather than a number from our laptop.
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

      // Measure building the *other* view on the model we just parsed. No diffing and no highlighter
      // work happens here — if this came close to `parse` we would be re-parsing, which is exactly
      // the claim this cell is meant to check instead of assert.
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
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
          <div>
            <p className="lp-eyebrow">Performance</p>
            <h2 className="lp-title mt-2 text-[1.6rem]">The parse is not the bottleneck</h2>
            <p className="lp-lead mt-4 max-w-[46ch] text-[13.5px]">
              Parsing, diffing and row construction run once per file. Everything after that — mode, wrap, theme, scroll
              — is a re-render of an already-built model, so it stays cheap in large files.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={run}
                disabled={running}
                className="rounded-md bg-[var(--accent)] px-3.5 py-2 text-[12.5px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {running ? "Rendering…" : `Render ${LINE_COUNT.toLocaleString()} lines`}
              </button>
              <span className="text-[12px] text-[var(--ink-faint)]">
                Measured in your browser, on this input — not a benchmark footnote.
              </span>
            </div>

            <dl className="mt-7 grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-solid border-[var(--line)] bg-[var(--line)]">
              {[
                { term: "lines", value: LINE_COUNT.toLocaleString() },
                { term: "parse", value: result ? `${result.parse} ms` : "—" },
                { term: "build split", value: result ? `${result.retoggle} ms` : "—" },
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

          <div className="lp-card min-w-0 overflow-hidden">
            {file ? (
              <div className="h-[320px] overflow-auto">
                <DiffView
                  diffFile={file}
                  diffViewTheme={colorScheme === "light" ? "light" : "dark"}
                  diffViewHighlight
                  diffViewFontSize={11.5}
                  registerHighlighter={shiki}
                />
              </div>
            ) : (
              <div className="flex h-[320px] flex-col items-center justify-center gap-2 px-6 text-center">
                <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--ink-faint)]">
                  {running ? "building rows…" : "nothing rendered yet"}
                </span>
                <p className="max-w-[34ch] text-[12.5px] leading-relaxed text-[var(--ink-faint)]">
                  {running
                    ? "Generating the fixture, diffing it and building the row model."
                    : `Press the button to build a ${LINE_COUNT.toLocaleString()}-line diff in this panel and time it.`}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
