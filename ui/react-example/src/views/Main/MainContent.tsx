import { IconArrowUpRight } from "@tabler/icons-react";
import { useState } from "react";

import { ApiAndFaq } from "./ApiAndFaq";
import { DemoSection } from "./DemoSection";
import { Hero } from "./Hero";
import { demoCards } from "./mainContentData";
import { PerfSection } from "./PerfSection";
import { StatBand } from "./RepoStats";
import { RuntimeTabs } from "./RuntimeTabs";

import type { DiffFile } from "@git-diff-view/react";

import "./landing.css";

const ExampleLinks = () => (
  <section
    id="examples"
    aria-labelledby="examples-title"
    className="lp-anchor border-b border-solid border-[var(--line-soft)]"
  >
    <div className="mx-auto w-full max-w-[1440px] px-5 py-8 md:px-10 md:py-10">
      <h2 id="examples-title" className="lp-eyebrow mb-3">
        Use your own changes
      </h2>
      <div className="lp-card grid divide-y divide-solid divide-[var(--line-soft)]">
        {demoCards.map(({ key, icon: Icon, title, description }) => (
          <a key={key} className="lp-example-link" href={`?type=${key}`}>
            <span className="lp-tile" aria-hidden="true">
              <Icon size={17} />
            </span>
            <span>
              <strong className="mb-0.5 block text-[14px] font-semibold">{title}</strong>
              <span className="block text-[13px] leading-relaxed text-[var(--ink-soft)]">{description}</span>
            </span>
            <IconArrowUpRight size={16} className="mt-0.5 text-[var(--accent)]" aria-hidden="true" />
          </a>
        ))}
      </div>
    </div>
  </section>
);

export const MainContent = () => {
  const [diffFile, setDiffFile] = useState<DiffFile>();

  return (
    <div className="lp-page lp-landing min-h-screen">
      <Hero />
      <DemoSection diffFile={diffFile} onUpdate={setDiffFile} />
      <ExampleLinks />
      <RuntimeTabs />
      <PerfSection />
      <ApiAndFaq />
      <StatBand />

      <footer className="lp-page border-t border-solid border-[var(--line-soft)]">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-6 py-6 md:px-10">
          <span className="text-[12px] text-[var(--ink-faint)]">git-diff-view · MIT</span>
          <span className="text-[12px] text-[var(--ink-faint)]">Built with @my-react · React, Vue, Solid, Svelte</span>
        </div>
      </footer>
    </div>
  );
};
