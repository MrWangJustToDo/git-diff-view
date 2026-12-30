import { SplitSide } from "@git-diff-view/core";
import { diffFontSizeName, addWidgetColorName, addWidgetBGName } from "@git-diff-view/utils";

import type { DiffFile } from "@git-diff-view/core";
import type { Accessor } from "solid-js";

export const DiffSplitAddWidget = (props: {
  index: number;
  class?: string;
  lineNumber: number;
  diffFile: DiffFile;
  side: SplitSide;
  onOpenAddWidget: (lineNumber: number, side: SplitSide) => void;
  onWidgetClick?: Accessor<{ current?: (lineNumber: number, side: SplitSide) => void }>;
}) => {
  return (
    <button
      data-add-widget={SplitSide[props.side]}
      class={
        "diff-add-widget-wrapper diff-add-widget invisible flex cursor-pointer select-none items-center justify-center rounded-md text-[1.2em] transition-transform hover:scale-110 group-hover:visible" +
        (props.class ? " " + props.class : "")
      }
      style={{
        width: `calc(var(${diffFontSizeName}) * 1.4)`,
        height: `calc(var(${diffFontSizeName}) * 1.4)`,
        top: `calc(var(${diffFontSizeName}) * 0.1)`,
        color: `var(${addWidgetColorName})`,
        "background-color": `var(${addWidgetBGName})`,
      }}
      onMouseDown={(e) => {
        e.stopPropagation();
        props.onOpenAddWidget(props.lineNumber, props.side);
        props.onWidgetClick?.()?.current?.(props.lineNumber, props.side);
      }}
    >
      +
    </button>
  );
};

export const DiffUnifiedAddWidget = (props: {
  index: number;
  diffFile: DiffFile;
  lineNumber: number;
  side: SplitSide;
  onOpenAddWidget: (lineNumber: number, side: SplitSide) => void;
  onWidgetClick?: Accessor<{ current?: (lineNumber: number, side: SplitSide) => void }>;
}) => {
  return (
    <button
      data-add-widget={SplitSide[props.side]}
      class="diff-add-widget-wrapper diff-add-widget invisible absolute left-[100%] flex translate-x-[-50%] cursor-pointer select-none items-center justify-center rounded-md text-[1.2em] transition-transform hover:scale-110 group-hover:visible"
      style={{
        width: `calc(var(${diffFontSizeName}) * 1.4)`,
        height: `calc(var(${diffFontSizeName}) * 1.4)`,
        top: `calc(var(${diffFontSizeName}) * 0.1)`,
        color: `var(${addWidgetColorName})`,
        "background-color": `var(${addWidgetBGName})`,
      }}
      onMouseDown={(e) => {
        e.stopPropagation();
        props.onOpenAddWidget(props.lineNumber, props.side);
        props.onWidgetClick?.()?.current?.(props.lineNumber, props.side);
      }}
    >
      +
    </button>
  );
};
