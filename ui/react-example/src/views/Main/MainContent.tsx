import { useState } from "react";

import { ApiAndFaq } from "./ApiAndFaq";
import { DemoSection } from "./DemoSection";
import { Hero } from "./Hero";
import { PerfSection } from "./PerfSection";
import { QuickStartSection } from "./QuickStartSection";
import { StatBand } from "./RepoStats";
import { RuntimeTabs } from "./RuntimeTabs";
import { Statement } from "./Statement";

import type { DiffFile } from "@git-diff-view/react";

/**
 * Landing page, read as a rhythm rather than a list of sections:
 *
 *   dense   hero — copy plus the real component
 *           stat band — hard numbers on hairlines
 *   sparse  statement — one sentence, the largest padding on the page
 *   dense   playground — the full component with every switch
 *   medium  runtimes — six tabs of real integration code
 *   medium  performance — measured in the visitor's browser on click
 *   dense   API table and FAQ — hairline grids, read after the demo convinces
 *   medium  quick start
 *
 * There used to be a row of four micro-demo cards between the statement and the playground. They
 * were cut because each one demoed a capability the playground already exposes as a toggle (mode,
 * wrap, highlighter, comment widgets) — the same feature shown twice, once small and once real.
 */
export const MainContent = () => {
  const [diffFile, setDiffFile] = useState<DiffFile>();

  return (
    <div className="lp-page lp-page-wrap min-h-screen">
      <Hero />
      <StatBand />
      <Statement />
      <DemoSection diffFile={diffFile} onUpdate={setDiffFile} />
      <RuntimeTabs />
      <PerfSection />
      <ApiAndFaq />
      <QuickStartSection />

      <footer className="lp-page border-t border-solid border-[var(--line-soft)]">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-6 py-6 md:px-10">
          <span className="text-[12px] text-[var(--ink-faint)]">git-diff-view · MIT</span>
          <span className="text-[12px] text-[var(--ink-faint)]">Built with @my-react · React, Vue, Solid, Svelte</span>
        </div>
      </footer>
    </div>
  );
};
