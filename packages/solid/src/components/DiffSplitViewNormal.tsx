import { getSplitContentLines, SplitSide } from "@git-diff-view/core";
import {
  borderColorName,
  diffAsideWidthName,
  diffFontSizeName,
  getDiffIdFromElement,
  removeAllSelection,
  syncScroll,
} from "@git-diff-view/utils";
import { createEffect, createMemo, createRenderEffect, createSignal, onCleanup, For, Show } from "solid-js";
import { isServer } from "solid-js/web";

import { useFontSize, useIsMounted, useTextWidth } from "../hooks";

import { DiffSplitContentLine } from "./DiffSplitContentLineNormal";
import { DiffSplitExtendLine } from "./DiffSplitExtendLineNormal";
import { DiffSplitHunkLine } from "./DiffSplitHunkLineNormal";
import { DiffSplitWidgetLine } from "./DiffSplitWidgetLineNormal";
import { hasVisibleSplitHunk } from "./hunkVisibility";

import type { DiffFile, DiffSplitContentLineItem } from "@git-diff-view/core";

const DiffSplitViewTable = (props: {
  side: SplitSide;
  diffFile: DiffFile;
  lines: readonly DiffSplitContentLineItem[];
  onSelect?: (side?: SplitSide) => void;
  selectState: { current?: SplitSide };
}) => {
  const className = createMemo(() => (props.side === SplitSide.new ? "new-diff-table" : "old-diff-table"));

  const hasSplitHunk = (index: number) => {
    // Read the reactive lines prop so hunk visibility follows diff notifications.
    void props.lines;
    return hasVisibleSplitHunk(props.diffFile, index);
  };

  // eslint-disable-next-line solid/reactivity -- selectState is a mutable ref-like object, only .current changes
  const selectState = props.selectState;

  const onMouseDown = (e: MouseEvent) => {
    let ele = e.target as HTMLElement | null;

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

  return (
    <table class={`${className()} w-full border-collapse border-spacing-0`} data-mode={SplitSide[props.side]}>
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
      <tbody class="diff-table-body leading-[1.6]" onMouseDown={onMouseDown}>
        <For each={props.lines}>
          {(item) => (
            <>
              <Show when={hasSplitHunk(item.index)}>
                <DiffSplitHunkLine
                  index={item.index}
                  side={props.side}
                  lineNumber={item.lineNumber}
                  diffFile={props.diffFile}
                />
              </Show>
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
            </>
          )}
        </For>
        <Show when={hasSplitHunk(props.diffFile.splitLineLength)}>
          <DiffSplitHunkLine
            side={props.side}
            index={props.diffFile.splitLineLength}
            lineNumber={props.diffFile.splitLineLength}
            diffFile={props.diffFile}
          />
        </Show>
      </tbody>
    </table>
  );
};

export const DiffSplitViewNormal = (props: { diffFile: DiffFile }) => {
  const [lines, setLines] = createSignal<DiffSplitContentLineItem[]>([]);

  createRenderEffect(() => {
    const diffFile = props.diffFile;
    const update = () => setLines(getSplitContentLines(diffFile));

    update();
    if (!isServer) onCleanup(diffFile.subscribe(update));
  });

  const isMounted = useIsMounted();

  const [ref1, setRef1] = createSignal<HTMLDivElement | null>(null);

  const [ref2, setRef2] = createSignal<HTMLDivElement | null>(null);

  const [styleRef, setStyleRef] = createSignal<HTMLStyleElement | null>(null);

  const maxText = createMemo(() => Math.max(props.diffFile.fileLineLength, props.diffFile.splitLineLength).toString());

  const initSyncScroll = () => {
    if (!isMounted()) return;
    const left = ref1();
    const right = ref2();
    if (!left || !right) return;
    const clean = syncScroll(left, right);
    onCleanup(clean);
  };

  createEffect(initSyncScroll);

  const selectState = { current: undefined as SplitSide | undefined };

  const onSelect = (side?: SplitSide) => {
    const ele = styleRef();

    if (!ele) return;

    if (!side) {
      ele.textContent = "";
    } else {
      ele.textContent = `#${getId()} [data-state="extend"] {user-select: none} \n#${getId()} [data-state="hunk"] {user-select: none} \n#${getId()} [data-state="widget"] {user-select: none}`;
    }
  };

  const fontSize = useFontSize();

  const font = createMemo(() => ({ fontSize: `${fontSize() || 14}px`, fontFamily: "Menlo, Consolas, monospace" }));

  const width = useTextWidth({ text: maxText, font });

  const computedWidth = createMemo(() => Math.max(40, width() + 20));

  const getId = () => `diff-split-view-${props.diffFile.getId()}`;

  return (
    <div class="split-diff-view split-diff-view-normal flex w-full basis-[50%]">
      <style data-select-style ref={setStyleRef} />
      <div
        class="old-diff-table-wrapper diff-table-scroll-container w-full overflow-x-auto overflow-y-hidden"
        ref={setRef1}
        style={{
          [diffAsideWidthName]: `${Math.round(computedWidth())}px`,
          "overscroll-behavior-x": "none",
          "font-family": "Menlo, Consolas, monospace",
          "font-size": `var(${diffFontSizeName})`,
        }}
      >
        <DiffSplitViewTable
          side={SplitSide.old}
          diffFile={props.diffFile}
          lines={lines()}
          onSelect={onSelect}
          selectState={selectState}
        />
      </div>
      <div class="diff-split-line w-[1.5px]" style={{ "background-color": `var(${borderColorName})` }} />
      <div
        class="new-diff-table-wrapper diff-table-scroll-container w-full overflow-x-auto overflow-y-hidden"
        ref={setRef2}
        style={{
          [diffAsideWidthName]: `${Math.round(computedWidth())}px`,
          "overscroll-behavior-x": "none",
          "font-family": "Menlo, Consolas, monospace",
          "font-size": `var(${diffFontSizeName})`,
        }}
      >
        <DiffSplitViewTable
          side={SplitSide.new}
          diffFile={props.diffFile}
          lines={lines()}
          onSelect={onSelect}
          selectState={selectState}
        />
      </div>
    </div>
  );
};
