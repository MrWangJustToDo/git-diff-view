import { getSplitContentLines } from "@git-diff-view/core";
import {
  diffAsideWidthName,
  diffFontSizeName,
  removeAllSelection,
  syncScroll,
  borderColorName,
  getDiffIdFromElement,
} from "@git-diff-view/utils";
import { Fragment, computed, defineComponent, ref, shallowRef, watchPostEffect } from "vue";

import { useFontSize } from "../context";
import { useIsMounted } from "../hooks/useIsMounted";
import { useSubscribeDiffFile } from "../hooks/useSubscribeDiffFile";
import { useTextWidth } from "../hooks/useTextWidth";

import { DiffSplitContentLine } from "./DiffSplitContentLineNormal";
import { DiffSplitExtendLine } from "./DiffSplitExtendLineNormal";
import { DiffSplitHunkLine } from "./DiffSplitHunkLineNormal";
import { DiffSplitWidgetLine } from "./DiffSplitWidgetLineNormal";
import { SplitSide } from "./DiffView";
import { hasVisibleSplitHunk } from "./hunkVisibility";

import type { DiffFile, DiffSplitContentLineItem } from "@git-diff-view/core";

const DiffSplitViewTable = defineComponent(
  (props: {
    side: SplitSide;
    diffFile: DiffFile;
    lines: readonly DiffSplitContentLineItem[];
    onSelect?: (side?: SplitSide) => void;
    selectState: { current?: SplitSide };
  }) => {
    const className = computed(() => (props.side === SplitSide.new ? "new-diff-table" : "old-diff-table"));

    const selectState = props.selectState;

    const onMouseDown = (e: MouseEvent) => {
      let ele: Element | null = e.target as HTMLElement;

      // Clicking inside an editable widget field must not clear the text selection
      const isEditable =
        !!ele &&
        ele instanceof Element &&
        !!ele.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])');

      if (ele && ele?.nodeName === "BUTTON") {
        if (!isEditable) removeAllSelection();
        return;
      }

      const id = getDiffIdFromElement(ele as HTMLElement);

      if (id && id !== `diff-root${props.diffFile.getId()}`) {
        return;
      }

      while (ele && ele instanceof HTMLElement) {
        const state = ele.getAttribute("data-state");
        if (state) {
          if (state === "extend" || state === "hunk" || state === "widget") {
            if (selectState.current !== undefined) {
              selectState.current = undefined;
              props.onSelect?.(undefined);
              if (!isEditable) removeAllSelection();
            }
          } else {
            if (selectState.current !== props.side) {
              selectState.current = props.side;
              props.onSelect?.(props.side);
              if (!isEditable) removeAllSelection();
            }
          }
          return;
        }
        ele = ele.parentElement;
      }
    };

    return () => {
      return (
        <table class={className.value + " w-full border-collapse border-spacing-0"} data-mode={SplitSide[props.side]}>
          <colgroup>
            <col class={`diff-table-${SplitSide[props.side]}-num-col`} />
            <col class={`diff-table-${SplitSide[props.side]}-content-col`} />
          </colgroup>
          <thead class="hidden">
            <tr>
              <th scope="col">{SplitSide[props.side]} line number</th>
              <th scope="col">{SplitSide[props.side]} line content</th>
            </tr>
          </thead>
          <tbody class="diff-table-body leading-[1.6]" onMousedown={onMouseDown}>
            {props.lines.map((item) => (
              <Fragment key={item.index}>
                {hasVisibleSplitHunk(props.diffFile, item.index) && (
                  <DiffSplitHunkLine
                    index={item.index}
                    side={props.side}
                    lineNumber={item.lineNumber}
                    diffFile={props.diffFile}
                  />
                )}
                <DiffSplitContentLine
                  index={item.index}
                  side={props.side}
                  lineNumber={item.lineNumber}
                  diffFile={props.diffFile}
                />
                <DiffSplitWidgetLine
                  index={item.index}
                  side={props.side}
                  lineNumber={item.lineNumber}
                  diffFile={props.diffFile}
                />
                <DiffSplitExtendLine
                  index={item.index}
                  side={props.side}
                  lineNumber={item.lineNumber}
                  diffFile={props.diffFile}
                />
              </Fragment>
            ))}
            {hasVisibleSplitHunk(props.diffFile, props.diffFile.splitLineLength) && (
              <DiffSplitHunkLine
                side={props.side}
                index={props.diffFile.splitLineLength}
                lineNumber={props.diffFile.splitLineLength}
                diffFile={props.diffFile}
              />
            )}
          </tbody>
        </table>
      );
    };
  },
  { name: "DiffSplitViewTable", props: ["diffFile", "lines", "side", "onSelect", "selectState"] }
);

export const DiffSplitViewNormal = defineComponent(
  (props: { diffFile: DiffFile }) => {
    const lines = shallowRef<DiffSplitContentLineItem[]>([]);

    useSubscribeDiffFile(props, (diffFile) => {
      lines.value = getSplitContentLines(diffFile);
    });

    const isMounted = useIsMounted();

    const ref1 = ref<HTMLDivElement>();

    const ref2 = ref<HTMLDivElement>();

    const styleRef = ref<HTMLStyleElement>();

    const maxText = computed(() => Math.max(props.diffFile.splitLineLength, props.diffFile.fileLineLength).toString());

    const initSyncScroll = (onClean: (cb: () => void) => void) => {
      if (!isMounted.value) return;
      const left = ref1.value;
      const right = ref2.value;
      if (!left || !right) return;
      const clean = syncScroll(left, right);
      onClean(clean);
    };

    watchPostEffect(initSyncScroll);

    const onSelect = (side?: SplitSide) => {
      const ele = styleRef.value;

      if (!ele) return;

      if (!side) {
        ele.textContent = "";
      } else {
        const id = `diff-root${props.diffFile.getId()}`;
        ele.textContent = `#${id} [data-state="extend"] {user-select: none} \n#${id} [data-state="hunk"] {user-select: none} \n#${id} [data-state="widget"] {user-select: none}`;
      }
    };

    const fontSize = useFontSize();

    const selectState = { current: undefined as SplitSide | undefined };

    const font = computed(() => ({ fontSize: fontSize?.value + "px", fontFamily: "Menlo, Consolas, monospace" }));

    const width = useTextWidth({ text: maxText, font });

    const computedWidth = computed(() => Math.max(40, width.value + 20));

    return () => {
      return (
        <div class="split-diff-view split-diff-view-normal flex w-full basis-[50%]">
          <style data-select-style ref={styleRef} />
          <div
            class="old-diff-table-wrapper diff-table-scroll-container w-full overflow-x-auto overflow-y-hidden"
            ref={ref1}
            style={{
              [diffAsideWidthName]: `${Math.round(computedWidth.value)}px`,
              overscrollBehaviorX: "none",
              fontFamily: "Menlo, Consolas, monospace",
              fontSize: `var(${diffFontSizeName})`,
            }}
          >
            <DiffSplitViewTable
              side={SplitSide.old}
              diffFile={props.diffFile}
              lines={lines.value}
              onSelect={onSelect}
              selectState={selectState}
            />
          </div>
          <div class="diff-split-line w-[1.5px]" style={{ backgroundColor: `var(${borderColorName})` }} />
          <div
            class="new-diff-table-wrapper diff-table-scroll-container w-full overflow-x-auto overflow-y-hidden"
            ref={ref2}
            style={{
              [diffAsideWidthName]: `${Math.round(computedWidth.value)}px`,
              overscrollBehaviorX: "none",
              fontFamily: "Menlo, Consolas, monospace",
              fontSize: `var(${diffFontSizeName})`,
            }}
          >
            <DiffSplitViewTable
              side={SplitSide.new}
              diffFile={props.diffFile}
              lines={lines.value}
              onSelect={onSelect}
              selectState={selectState}
            />
          </div>
        </div>
      );
    };
  },
  { name: "DiffSplitViewNormal", props: ["diffFile"] }
);
