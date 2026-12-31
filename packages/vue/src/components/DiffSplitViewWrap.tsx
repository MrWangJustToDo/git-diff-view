import { getSplitContentLines } from "@git-diff-view/core";
import { diffAsideWidthName, diffFontSizeName, getDiffIdFromElement, removeAllSelection } from "@git-diff-view/utils";
import { Fragment, computed, defineComponent, ref } from "vue";

import { SplitSide } from "..";
import { useFontSize } from "../context";
import { useSubscribeDiffFile } from "../hooks/useSubscribeDiffFile";
import { useTextWidth } from "../hooks/useTextWidth";

import { DiffSplitContentLine } from "./DiffSplitContentLineWrap";
import { DiffSplitExtendLine } from "./DiffSplitExtendLineWrap";
import { DiffSplitHunkLine } from "./DiffSplitHunkLineWrap";
import { DiffSplitWidgetLine } from "./DiffSplitWidgetLineWrap";
import { hasVisibleSplitHunk } from "./hunkVisibility";

import type { DiffFile } from "@git-diff-view/core";

export const DiffSplitViewWrap = defineComponent(
  (props: { diffFile: DiffFile }) => {
    const lines = ref(getSplitContentLines(props.diffFile));

    const maxText = computed(() => Math.max(props.diffFile.splitLineLength, props.diffFile.fileLineLength).toString());

    const styleRef = ref<HTMLStyleElement | null>(null);

    const selectState = { current: undefined as SplitSide | undefined };

    const onSelect = (side?: SplitSide) => {
      const ele = styleRef.value;

      if (!ele) return;

      if (!side) {
        ele.textContent = "";
      } else {
        const id = `diff-root${props.diffFile.getId()}`;
        ele.textContent = `#${id} [data-side="${SplitSide[side === SplitSide.old ? SplitSide.new : SplitSide.old]}"] {user-select: none} \n#${id} [data-state="extend"] {user-select: none} \n#${id} [data-state="hunk"] {user-select: none} \n#${id} [data-state="widget"] {user-select: none}`;
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      let ele = e.target;

      // Clicking inside an editable widget field must not clear the text selection
      const isEditable =
        !!ele &&
        ele instanceof Element &&
        !!ele.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])');

      // need remove all the selection
      if (ele && ele instanceof HTMLElement && ele.nodeName === "BUTTON") {
        if (!isEditable) removeAllSelection();
        return;
      }

      const id = getDiffIdFromElement(ele as HTMLElement);

      if (id && id !== `diff-root${props.diffFile.getId()}`) {
        return;
      }

      while (ele && ele instanceof HTMLElement) {
        const state = ele.getAttribute("data-state");
        const side = ele.getAttribute("data-side") as unknown as SplitSide;
        if (side) {
          if (selectState.current !== (SplitSide[side as unknown as SplitSide] as unknown as SplitSide)) {
            selectState.current = SplitSide[side] as unknown as SplitSide;
            onSelect(SplitSide[side] as unknown as SplitSide);
            if (!isEditable) removeAllSelection();
          }
        }
        if (state) {
          if (state === "extend" || state === "hunk" || state === "widget") {
            if (selectState.current !== undefined) {
              selectState.current = undefined;
              onSelect(undefined);
              if (!isEditable) removeAllSelection();
            }
            return;
          } else {
            return;
          }
        }

        ele = ele.parentElement;
      }
    };

    const fontSize = useFontSize();

    const font = computed(() => ({ fontSize: fontSize?.value + "px", fontFamily: "Menlo, Consolas, monospace" }));

    useSubscribeDiffFile(props, (diffFile) => {
      lines.value = getSplitContentLines(diffFile);
    });

    const width = useTextWidth({ text: maxText, font });

    const computedWidth = computed(() => Math.max(40, width.value + 20));

    return () => {
      return (
        <div class="split-diff-view split-diff-view-warp w-full">
          <div
            class="diff-table-wrapper w-full"
            style={{
              [diffAsideWidthName]: `${Math.round(computedWidth.value)}px`,
              fontFamily: "Menlo, Consolas, monospace",
              fontSize: `var(${diffFontSizeName})`,
            }}
          >
            <style data-select-style ref={styleRef} />
            <table class="diff-table w-full table-fixed border-collapse border-spacing-0">
              <colgroup>
                <col class="diff-table-old-num-col" width={Math.round(computedWidth.value)} />
                <col class="diff-table-old-content-col" />
                <col class="diff-table-new-num-col" width={Math.round(computedWidth.value)} />
                <col class="diff-table-new-content-col" />
              </colgroup>
              <thead class="hidden">
                <tr>
                  <th scope="col">old line number</th>
                  <th scope="col">old line content</th>
                  <th scope="col">new line number</th>
                  <th scope="col">new line content</th>
                </tr>
              </thead>
              <tbody class="diff-table-body leading-[1.6]" onMousedown={onMouseDown}>
                {lines.value.map((item) => (
                  <Fragment key={item.index}>
                    {hasVisibleSplitHunk(props.diffFile, item.index) && (
                      <DiffSplitHunkLine index={item.index} lineNumber={item.lineNumber} diffFile={props.diffFile} />
                    )}
                    <DiffSplitContentLine index={item.index} lineNumber={item.lineNumber} diffFile={props.diffFile} />
                    <DiffSplitWidgetLine index={item.index} lineNumber={item.lineNumber} diffFile={props.diffFile} />
                    <DiffSplitExtendLine index={item.index} lineNumber={item.lineNumber} diffFile={props.diffFile} />
                  </Fragment>
                ))}
                {hasVisibleSplitHunk(props.diffFile, props.diffFile.splitLineLength) && (
                  <DiffSplitHunkLine
                    index={props.diffFile.splitLineLength}
                    lineNumber={props.diffFile.splitLineLength}
                    diffFile={props.diffFile}
                  />
                )}
              </tbody>
            </table>
          </div>
        </div>
      );
    };
  },
  { name: "DiffSplitViewWrap", props: ["diffFile"] }
);
