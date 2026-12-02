import { CopyButton } from "@mantine/core";
import { IconArrowRight, IconBrandGithub, IconCheck, IconCopy } from "@tabler/icons-react";

import { HeroDiffPanel } from "./HeroDiffPanel";
import { frameWorkNames, goto, installCmd } from "./mainContentData";

/**
 * Opening section, option A: the copy takes a quiet five columns and the product takes the other
 * seven. The right column is the component rendering a real diff — no screenshot, no hand-tokenised
 * code sample — and on narrow screens it simply falls under the copy and goes full width.
 */
export const Hero = () => (
  <section className="lp-hero lp-page border-b border-solid border-[var(--line-soft)]">
    <div className="mx-auto w-full max-w-[1440px] px-6 pb-12 pt-12 md:px-10 md:pb-14 md:pt-16">
      <div className="grid grid-cols-1 items-start gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="lg:pt-1">
          <div className="flex items-center gap-3">
            <p className="lp-eyebrow">Git diff view</p>
            <span className="rounded-full border border-solid border-[var(--line)] px-2 py-0.5 text-[11px] text-[var(--ink-faint)]">
              v0.1 · Lynx support
            </span>
          </div>

          <h1 className="lp-hero-title mt-4">
            A diff view for
            <br />
            every framework
          </h1>

          <p className="lp-lead mt-5 max-w-[46ch]">
            Parse, highlight and render any git diff — split or unified — with one API across React, Vue, Solid, Svelte,
            Lynx and the terminal.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => goto("git-playground")}
              className="group inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-[13.5px] font-medium text-[var(--on-accent)] transition-opacity hover:opacity-90"
            >
              Open the playground
              <IconArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
            </button>

            <CopyButton value={installCmd} timeout={2000}>
              {({ copied, copy }) => (
                <button type="button" onClick={copy} className="lp-cmd">
                  <span className="text-[var(--ink-faint)]">$</span>
                  {installCmd}
                  {copied ? (
                    <IconCheck size={13} className="text-[var(--accent)]" />
                  ) : (
                    <IconCopy size={13} className="text-[var(--ink-faint)]" />
                  )}
                </button>
              )}
            </CopyButton>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {frameWorkNames.map((name) => (
              <span
                key={name}
                className="rounded-md border border-solid border-[var(--line)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink-faint)]"
              >
                {name}
              </span>
            ))}

            <a
              href="https://github.com/MrWangJustToDo/git-diff-view"
              target="_blank"
              rel="noreferrer"
              className="ml-1 inline-flex items-center gap-1.5 text-[12px] text-[var(--ink-soft)] transition-colors hover:text-[var(--ink)]"
            >
              <IconBrandGithub size={14} />
              Source
            </a>
          </div>
        </div>

        <div className="relative">
          <HeroDiffPanel />

          <p className="lp-hero-caption">
            Gutter, wrap and hunk bars all come from the component. The frame around them is the only chrome on this
            page.
          </p>
        </div>
      </div>
    </div>
  </section>
);
