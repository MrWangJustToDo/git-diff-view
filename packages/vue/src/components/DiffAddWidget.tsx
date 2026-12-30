import { addWidgetBGName, addWidgetColorName, diffFontSizeName } from "@git-diff-view/utils";

import { SplitSide } from "./DiffView";

import type { DiffFile } from "@git-diff-view/core";

export const DiffSplitAddWidget = ({
  side,
  className,
  lineNumber,
  onWidgetClick,
  onOpenAddWidget,
}: {
  index: number;
  className?: string;
  lineNumber: number;
  diffFile: DiffFile;
  side: SplitSide;
  onOpenAddWidget: (lineNumber: number, side: SplitSide) => void;
  onWidgetClick?: (event: "onAddWidgetClick", lineNumber: number, side: SplitSide) => void;
}) => {
  return (
    <button
      data-add-widget={SplitSide[side]}
      class={
        "diff-add-widget-wrapper diff-add-widget invisible flex cursor-pointer select-none items-center justify-center rounded-md text-[1.2em] transition-transform hover:scale-110 group-hover:visible" +
        (className ? " " + className : "")
      }
      style={{
        width: `calc(var(${diffFontSizeName}) * 1.4)`,
        height: `calc(var(${diffFontSizeName}) * 1.4)`,
        top: `calc(var(${diffFontSizeName}) * 0.1)`,
        color: `var(${addWidgetColorName})`,
        backgroundColor: `var(${addWidgetBGName})`,
      }}
      onMousedown={(e) => {
        e.stopPropagation();
        onOpenAddWidget(lineNumber, side);
        onWidgetClick?.("onAddWidgetClick", lineNumber, side);
      }}
    >
      +
    </button>
  );
};

export const DiffUnifiedAddWidget = ({
  lineNumber,
  side,
  onWidgetClick,
  onOpenAddWidget,
}: {
  index: number;
  diffFile: DiffFile;
  lineNumber: number;
  side: SplitSide;
  onOpenAddWidget: (lineNumber: number, side: SplitSide) => void;
  onWidgetClick?: (event: "onAddWidgetClick", lineNumber: number, side: SplitSide) => void;
}) => {
  return (
    <button
      data-add-widget={SplitSide[side]}
      class="diff-add-widget-wrapper diff-add-widget invisible absolute left-[100%] flex translate-x-[-50%] cursor-pointer select-none items-center justify-center rounded-md text-[1.2em] transition-transform hover:scale-110 group-hover:visible"
      style={{
        width: `calc(var(${diffFontSizeName}) * 1.4)`,
        height: `calc(var(${diffFontSizeName}) * 1.4)`,
        top: `calc(var(${diffFontSizeName}) * 0.1)`,
        color: `var(${addWidgetColorName})`,
        backgroundColor: `var(${addWidgetBGName})`,
      }}
      onMousedown={(e) => {
        e.stopPropagation();
        onOpenAddWidget(lineNumber, side);
        onWidgetClick?.("onAddWidgetClick", lineNumber, side);
      }}
    >
      +
    </button>
  );
};
