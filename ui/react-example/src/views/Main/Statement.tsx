/**
 * The breath between the numbers and the playground.
 *
 * Every section around it is a dense panel, so the page needs one place where it says a single
 * thing and gets out of the way. The measure is deliberately short (18ch) and the block padding is
 * the largest on the page — that asymmetry is the rhythm, not decoration.
 */
export const Statement = () => (
  <section className="lp-statement lp-page border-b border-solid border-[var(--line-soft)]">
    <div className="mx-auto w-full max-w-[1440px] px-6 md:px-10">
      <p className="lp-statement-text">
        One diff.
        <br />
        Six runtimes.
        <br />
        <span className="text-[var(--ink-faint)]">Zero re-parsing.</span>
      </p>
    </div>
  </section>
);
