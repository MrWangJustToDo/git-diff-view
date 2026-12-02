import { generateDiffFile } from "@git-diff-view/file";
import { DiffModeEnum, DiffView } from "@git-diff-view/react";
import { useMantineColorScheme } from "@mantine/core";
import { useState } from "react";

import type { DiffViewProps } from "@git-diff-view/react";

/**
 * The hero visual is the component itself: a thirteen line diff that stops memoising `undefined`
 * and caches only real results, with one review note hanging off the replaced line. Everything
 * inside the frame is real `<DiffView>` output, so nothing here can drift from the product.
 */
const oldSource = `const cache = new Map();

export function memo(fn) {
  return (arg) => {
    if (cache.has(arg)) {
      return cache.get(arg);
    }

    const value = fn(arg);
    cache.set(arg, value);
    return value;
  };
}
`;

const newSource = `const cache = new Map();

export function memo(fn) {
  return (arg) => {
    if (cache.has(arg)) {
      return cache.get(arg);
    }

    const value = fn(arg);
    if (value !== undefined) {
      cache.set(arg, value);
    }
    return value;
  };
}
`;

const heroDiffFile = generateDiffFile("memo.js", oldSource, "memo.js", newSource, "javascript", "javascript");
heroDiffFile.initRaw();

/** One note on the last added line, so it lands after the whole replacement instead of splitting it. */
const heroNotes: DiffViewProps<string[]>["extendData"] = {
  oldFile: {},
  newFile: { 12: { data: ["Skips caching undefined."] } },
};

const modes = [
  { value: DiffModeEnum.Split, label: "Split" },
  { value: DiffModeEnum.Unified, label: "Unified" },
] as const;

export const HeroDiffPanel = () => {
  const { colorScheme } = useMantineColorScheme();

  const [mode, setMode] = useState<DiffModeEnum>(DiffModeEnum.Split);

  return (
    <div className="lp-hero-panel">
      <div className="lp-panel-bar">
        <span className="lp-panel-path">memo.js</span>

        <span className="lp-panel-count">
          <span className="lp-panel-count-add">+3</span>
          <span className="lp-panel-count-del">−1</span>
        </span>

        {/* Sits inline in the file bar rather than straddling the border: a corner tag overlapped
            the mode switch and covered it. */}
        <span className="lp-panel-tag">live component</span>

        <div className="lp-panel-toggle">
          {modes.map((item) => (
            <button
              key={item.label}
              type="button"
              aria-pressed={mode === item.value}
              onClick={() => setMode(item.value)}
              className={mode === item.value ? "lp-toggle-on" : "lp-toggle-off"}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="lp-panel-body">
        <DiffView
          diffFile={heroDiffFile}
          diffViewTheme={colorScheme === "light" ? "light" : "dark"}
          diffViewMode={mode}
          diffViewFontSize={13}
          diffViewHighlight
          extendData={heroNotes}
          renderExtendLine={({ data }) =>
            data && data.length ? (
              <div className="lp-note">
                <span className="lp-note-avatar">W</span>
                <span>
                  <span className="lp-note-meta">review note</span>
                  <span className="lp-note-body">{data[0]}</span>
                </span>
              </div>
            ) : null
          }
        />
      </div>
    </div>
  );
};
