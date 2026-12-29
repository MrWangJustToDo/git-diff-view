import { useState } from "react";

/**
 * API table and FAQ: the two reference blocks a developer reads *after* the demo convinces them.
 *
 * Both are hairline grids rather than cards — eight bordered boxes would out-shout the playground
 * above. The FAQ is a disclosure list because closed questions are scannable and open ones are the
 * only thing that needs space.
 */

type ApiRow = {
  prop: string;
  type: string;
  default: string;
  note: string;
};

const apiRows: ApiRow[] = [
  {
    prop: "diffFile",
    type: "DiffFile",
    default: "—",
    note: "The parsed model. Build it once and pass it in; the component never re-parses it.",
  },
  {
    prop: "data",
    type: "{ oldFile, newFile, hunks }",
    default: "—",
    note: "Alternative to diffFile when you already have raw patch text instead of a model.",
  },
  {
    prop: "diffViewMode",
    type: "DiffModeEnum",
    default: "SplitGitHub",
    note: "Split or unified. Switching is a re-render, not a new parse.",
  },
  {
    prop: "diffViewWrap",
    type: "boolean",
    default: "false",
    note: "Wrap long lines with the gutter and indentation kept aligned.",
  },
  {
    prop: "diffViewHighlight",
    type: "boolean",
    default: "false",
    note: "Enable syntax highlighting with the bundled engine or a registered highlighter.",
  },
  {
    prop: "diffViewTheme",
    type: '"light" | "dark"',
    default: '"light"',
    note: "Only affects the diff surface — the surrounding shell is yours.",
  },
  {
    prop: "registerHighlighter",
    type: "DiffHighlighter",
    default: "lowlight",
    note: "Swap in shiki, lezer, refractor or your own engine.",
  },
  {
    prop: "renderExtendLine",
    type: "({ side, data, lineNumber }) => ReactNode",
    default: "—",
    note: "Render a row under a line — review notes, coverage, blame.",
  },
];

type FaqItem = { question: string; answer: string };

const faqItems: FaqItem[] = [
  {
    question: "Does switching split ⇄ unified re-parse the file?",
    answer:
      "You can build a DiffFile and reuse it while changing the layout. With the same diff instance, switching layouts does not require a new parse of the patch.",
  },
  {
    question: "How do I highlight a language the bundled engine does not know?",
    answer:
      "Pass registerHighlighter and return highlight tokens yourself. The component calls it with the file language from the diff header and uses whatever you return; shiki, lezer and refractor all work this way, and you can keep the bundled lowlight as a fallback.",
  },
  {
    question: "Can I render the same diff in more than one framework?",
    answer:
      "Yes — that is the point of the core package. A DiffFile instance is framework-agnostic, so a React app can parse once and hand the same model to a Vue, Solid, Svelte or Lynx renderer without round-tripping through a diff string.",
  },
  {
    question: "How does this scale to very large diffs?",
    answer:
      "The cost depends on the number of rows, highlighting, and the render settings. Use range mode to focus on a subset, or run the performance example above to measure parsing and row construction in your browser.",
  },
];

export const ApiAndFaq = () => {
  const [open, setOpen] = useState<number>();

  return (
    <section className="lp-band border-b border-solid border-[var(--line-soft)]">
      <div className="mx-auto w-full max-w-[1440px] px-6 py-14 md:px-10 md:py-20">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <p className="lp-eyebrow">API</p>
            <h2 className="lp-title mt-2 text-[1.6rem]">The props that matter</h2>

            {/* Table on wide screens, where the three columns fit side by side. */}
            <div className="mt-7 hidden overflow-hidden rounded-lg border border-solid border-[var(--line)] md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-solid border-[var(--line)] bg-[var(--canvas-soft)]">
                    {["prop", "type", "default"].map((heading) => (
                      <th
                        key={heading}
                        className="px-3 py-2 font-mono text-[10px] font-normal uppercase tracking-[0.08em] text-[var(--ink-faint)]"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {apiRows.map((row) => (
                    <tr
                      key={row.prop}
                      className="border-b border-solid border-[var(--line-soft)] align-top last:border-b-0"
                    >
                      <td className="whitespace-nowrap px-3 pb-2.5 pt-2 font-mono text-[11.5px] text-[var(--ink)]">
                        {row.prop}
                      </td>
                      <td className="px-3 pb-2.5 pt-2 font-mono text-[11px] text-[var(--ink-soft)]">
                        {row.type}
                        <span className="mt-0.5 block font-sans text-[11.5px] leading-snug text-[var(--ink-faint)]">
                          {row.note}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 pb-2.5 pt-2 font-mono text-[11px] text-[var(--ink-faint)]">
                        {row.default}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Stacked on narrow screens: a three-column table at 375px either scrolls sideways or
                squeezes the note into two words per line. */}
            <ul className="mt-7 divide-y divide-[var(--line-soft)] rounded-lg border border-solid border-[var(--line)] md:hidden">
              {apiRows.map((row) => (
                <li key={row.prop} className="px-3 py-2.5">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <code className="font-mono text-[11.5px] text-[var(--ink)]">{row.prop}</code>
                    <code className="font-mono text-[10.5px] text-[var(--ink-faint)]">{row.type}</code>
                    <span className="ml-auto font-mono text-[10.5px] text-[var(--ink-faint)]">{row.default}</span>
                  </div>
                  <p className="mt-1 text-[11.5px] leading-snug text-[var(--ink-faint)]">{row.note}</p>
                </li>
              ))}
            </ul>

            <p className="mt-3 text-[12px] leading-relaxed text-[var(--ink-faint)]">
              Read the{" "}
              <a
                className="text-[var(--accent)] underline underline-offset-4"
                href="https://github.com/MrWangJustToDo/git-diff-view#component-props"
              >
                full component API
              </a>{" "}
              for more options.
            </p>
          </div>

          <div>
            <p className="lp-eyebrow">FAQ</p>
            <h2 className="lp-title mt-2 text-[1.6rem]">Questions that come up</h2>

            <div className="mt-7 border-t border-solid border-[var(--line)]">
              {faqItems.map((item, index) => {
                const isOpen = open === index;

                return (
                  <div key={item.question} className="border-b border-solid border-[var(--line)]">
                    <button
                      type="button"
                      onClick={() => setOpen(isOpen ? undefined : index)}
                      aria-expanded={isOpen}
                      className="flex w-full items-start justify-between gap-4 py-3 text-left"
                    >
                      <span className="text-[13px] font-medium leading-relaxed text-[var(--ink)]">{item.question}</span>
                      <span className="mt-0.5 shrink-0 font-mono text-[13px] leading-none text-[var(--ink-faint)]">
                        {isOpen ? "−" : "+"}
                      </span>
                    </button>

                    {isOpen ? (
                      <p className="pb-3 pr-8 text-[12.5px] leading-relaxed text-[var(--ink-soft)]">{item.answer}</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
