import { generateDiffFile } from "@git-diff-view/file";
import { DiffModeEnum, DiffView } from "@git-diff-view/react";
import { useComputedColorScheme } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { IconColumns, IconFileCode, IconFileDiff, IconLayoutList, IconMessageCircle } from "@tabler/icons-react";
import { useState } from "react";

import type { DiffViewProps } from "@git-diff-view/react";

const filePath = "src/cache.ts";
const oldSource = `const cache = new Map();

export function lookup(key) {
  const hit = cache.get(key);
  if (hit) return hit;

  const value = load(key);
  cache.set(key, value);
  return value;
}
`;

const newSource = `const cache = new Map();

export function lookup(key) {
  if (cache.has(key)) {
    return cache.get(key);
  }

  const value = load(key);
  cache.set(key, value);
  return value;
}
`;

const heroDiffFile = generateDiffFile(filePath, oldSource, filePath, newSource, "typescript", "typescript");
heroDiffFile.initRaw();

const heroNotes: DiffViewProps<string>["extendData"] = {
  oldFile: {},
  newFile: { 6: { data: "This keeps cached values like 0 and false." } },
};

const modes = [
  { value: DiffModeEnum.SplitGitHub, label: "Split", icon: IconColumns },
  { value: DiffModeEnum.Unified, label: "Unified", icon: IconLayoutList },
] as const;

export const HeroDiffPanel = () => {
  const theme = useComputedColorScheme("light", { getInitialValueInEffect: false });
  const narrow = useMediaQuery("(max-width: 639px)", false, { getInitialValueInEffect: false });
  const [selectedMode, setSelectedMode] = useState<DiffModeEnum>();
  const mode = selectedMode ?? (narrow ? DiffModeEnum.Unified : DiffModeEnum.SplitGitHub);

  return (
    <figure className="lp-hero-workbench" aria-label="Live diff of src/cache.ts">
      <figcaption className="lp-workbench-caption">
        <span className="lp-workbench-tab">
          <IconFileDiff size={16} aria-hidden="true" />
          Files changed <b aria-label="1 file">1</b>
        </span>
        <span>Interactive preview</span>
      </figcaption>

      <div className="lp-workbench-panel">
        <div className="lp-workbench-toolbar">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="lp-workbench-path">
              <IconFileCode size={16} className="shrink-0" aria-hidden="true" />
              {filePath}
            </span>
            <span
              className="lp-workbench-count"
              aria-label={`${heroDiffFile.additionLength} added and ${heroDiffFile.deletionLength} removed`}
            >
              <span>+{heroDiffFile.additionLength}</span>
              <span>−{heroDiffFile.deletionLength}</span>
            </span>
          </div>

          <div className="lp-workbench-modes" role="group" aria-label="Diff layout">
            {modes.map(({ icon: Icon, label, value }) => (
              <button key={label} type="button" aria-pressed={mode === value} onClick={() => setSelectedMode(value)}>
                <Icon size={14} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="lp-workbench-diff">
          <DiffView
            diffFile={heroDiffFile}
            diffViewTheme={theme}
            diffViewMode={mode}
            diffViewFontSize={narrow ? 12 : 13}
            diffViewHighlight
            diffViewWrap
            extendData={heroNotes}
            renderExtendLine={({ data }) =>
              data ? (
                <div className="lp-workbench-note">
                  <strong>
                    <IconMessageCircle size={15} aria-hidden="true" />
                    Review note
                  </strong>
                  <p>{data}</p>
                </div>
              ) : null
            }
          />
        </div>
      </div>
    </figure>
  );
};
