import { IconArrowDown, IconArrowRight, IconGitPullRequest } from "@tabler/icons-react";

import { HeroDiffPanel } from "./HeroDiffPanel";
import { frameWorkNames } from "./mainContentData";

export const Hero = () => (
  <section className="lp-hero" aria-labelledby="hero-title">
    <div className="lp-hero-grid mx-auto w-full max-w-[1440px] px-5 md:px-10">
      <div className="min-w-0">
        <p className="lp-hero-kicker">
          <IconGitPullRequest size={16} aria-hidden="true" />
          Open-source diff components
        </p>
        <h1 id="hero-title" className="lp-hero-title">
          Make code
          <br />
          changes clear.
        </h1>
        <p className="lp-hero-lead">
          Turn a Git patch or two files into a readable, syntax-highlighted diff. Show changes side by side or inline,
          and add review comments right where the code changes.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-2.5">
          <a href="#playground" className="lp-hero-action lp-hero-action-primary">
            Try the live demo <IconArrowDown size={17} aria-hidden="true" />
          </a>
          <a href="#get-started" className="lp-hero-action">
            Get started <IconArrowRight size={17} aria-hidden="true" />
          </a>
        </div>

        <div className="lp-runtime-strip">
          <p>Render it with</p>
          <ul className="flex flex-wrap gap-x-3 gap-y-1" aria-label="Supported renderers">
            {frameWorkNames.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
      </div>

      <HeroDiffPanel />
    </div>
  </section>
);
