import { IconArrowRight, IconGitPullRequest } from "@tabler/icons-react";

import { MainContentDiffAdvance, MainContentDiffConfig, MainContentDiffExample } from "../../components/MainContent";
import { WorkbenchPanel } from "../../components/Workbench";

import type { DiffFile } from "@git-diff-view/react";

export const DemoSection = ({
  diffFile,
  onUpdate,
}: {
  diffFile?: DiffFile;
  onUpdate: (diffFile: DiffFile) => void;
}) => (
  <section
    id="playground"
    className="lp-band lp-anchor border-b border-solid border-[var(--line-soft)]"
    aria-labelledby="playground-title"
  >
    <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-5 py-12 md:px-10 lg:grid-cols-[minmax(220px,1fr)_minmax(0,3fr)] lg:gap-10 lg:py-16">
      <div>
        <p className="lp-eyebrow">Live workbench</p>
        <h2 id="playground-title" className="lp-title lp-landing-heading mt-2">
          Review a change
        </h2>
        <p className="lp-lead mt-3">Use the file below to try the same controls your app can expose.</p>
        <ol className="lp-demo-steps mt-5">
          <li>Switch layouts to compare the old and new lines.</li>
          <li>Expand a hunk to see the surrounding code.</li>
          <li>Hover a changed line and use the plus button to leave a note.</li>
        </ol>
        <a
          className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)] hover:underline"
          href="#examples"
        >
          Use your own changes <IconArrowRight size={16} aria-hidden="true" />
        </a>
      </div>
      <WorkbenchPanel
        title="Files changed"
        icon={<IconGitPullRequest size={17} aria-hidden="true" />}
        actions={
          diffFile && (
            <span
              className="flex items-center gap-2 font-mono text-[12px]"
              aria-label={`${diffFile.additionLength} added, ${diffFile.deletionLength} removed`}
            >
              <span className="text-[var(--change-add)]">+{diffFile.additionLength}</span>
              <span className="text-[var(--change-remove)]">−{diffFile.deletionLength}</span>
            </span>
          )
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_185px]">
          <aside
            className="border-b border-solid border-[var(--line-soft)] p-3 md:p-4 lg:col-start-2 lg:row-start-1 lg:border-b-0"
            aria-label="Diff options"
          >
            <p className="mb-2 text-sm font-semibold">View options</p>
            <MainContentDiffConfig diffFile={diffFile} />
            <details className="mt-3 border-t border-solid border-[var(--line-soft)] pt-2">
              <summary className="cursor-pointer text-xs font-semibold">Advanced options</summary>
              <div className="mt-2">
                <MainContentDiffAdvance />
              </div>
            </details>
          </aside>
          <div className="relative h-[62vh] min-h-[360px] min-w-0 border-solid border-[var(--line-soft)] lg:col-start-1 lg:row-start-1 lg:border-r">
            <MainContentDiffExample onUpdate={onUpdate} />
          </div>
        </div>
      </WorkbenchPanel>
    </div>
  </section>
);
