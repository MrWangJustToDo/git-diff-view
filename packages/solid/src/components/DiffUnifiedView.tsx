import { getUnifiedContentLine, type DiffFile } from "@git-diff-view/core";
import { diffAsideWidthName, diffFontSizeName, getDiffIdFromElement, removeAllSelection } from "@git-diff-view/utils";
import { createEffect, createMemo, createSignal, onCleanup, For, Show } from "solid-js";

import { useEnableWrap, useFontSize, useTextWidth } from "../hooks";

import { DiffUnifiedContentLine } from "./DiffUnifiedContentLine";
import { DiffUnifiedExtendLine } from "./DiffUnifiedExtendLine";
import { DiffUnifiedHunkLine } from "./DiffUnifiedHunkLine";
import { DiffUnifiedWidgetLine } from "./DiffUnifiedWidgetLine";
import { hasVisibleUnifiedHunk } from "./hunkVisibility";

export const DiffUnifiedView = (props: { diffFile: DiffFile }) => {
  const getAllLines = () => getUnifiedContentLine(props.diffFile);

  const [lines, setLines] = createSignal(getAllLines());

  const hasUnifiedHunk = (index: number) => {
    // Read the reactive lines signal so hunk visibility follows diff notifications.
    void lines();
    return hasVisibleUnifiedHunk(props.diffFile, index);
  };

  const maxText = createMemo(() =>
    Math.max(props.diffFile.unifiedLineLength, props.diffFile.fileLineLength).toString()
  );

  createEffect(() => {
    const init = () => setLines(getAllLines);

    init();

    const unsubscribe = props.diffFile.subscribe(init);

    onCleanup(unsubscribe);
  });

  const fontSize = useFontSize();

  const enableWrap = useEnableWrap();

  const [styleRef, setStyleRef] = createSignal<HTMLStyleElement | null>();

  const selectState = { current: undefined as boolean | undefined };

  const onSelect = (s: boolean) => {
    const ele = styleRef();

    if (!ele) return;

    if (s) {
      ele.textContent = `#${getId()} [data-state="extend"] {user-select: none} \n#${getId()} [data-state="hunk"] {user-select: none} \n#${getId()} [data-state="widget"] {user-select: none}`;
    } else {
      ele.textContent = "";
    }
  };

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
          if (selectState.current !== false) {
            selectState.current = false;
            onSelect(false);
            if (!isEditable) removeAllSelection();
          }
        } else {
          if (selectState.current !== true) {
            selectState.current = true;
            onSelect(true);
            if (!isEditable) removeAllSelection();
          }
        }
        return;
      }
      ele = ele.parentElement;
    }
  };

  const font = createMemo(() => ({ fontSize: fontSize() + "px", fontFamily: "Menlo, Consolas, monospace" }));

  const width = useTextWidth({ text: maxText, font });

  const computedWidth = createMemo(() => Math.max(20, width() + 5));

  const getId = () => `diff-root${props.diffFile.getId()}`;

  return (
    <div class={`unified-diff-view ${enableWrap() ? "unified-diff-view-wrap" : "unified-diff-view-normal"} w-full`}>
      <style data-select-style ref={setStyleRef} />
      <div
        class="unified-diff-table-wrapper diff-table-scroll-container w-full overflow-x-auto overflow-y-hidden"
        style={{
          [diffAsideWidthName]: `${Math.round(computedWidth())}px`,
          "font-family": "Menlo, Consolas, monospace",
          "font-size": `var(${diffFontSizeName})`,
        }}
      >
        <table
          class={`unified-diff-table w-full border-collapse border-spacing-0 ${enableWrap() ? "table-fixed" : ""}`}
        >
          <colgroup>
            <col class="unified-diff-table-num-col" />
            <col class="unified-diff-table-content-col" />
          </colgroup>
          <thead class="hidden">
            <tr>
              <th scope="col">line number</th>
              <th scope="col">line content</th>
            </tr>
          </thead>
          <tbody class="diff-table-body leading-[1.6]" onMouseDown={onMouseDown}>
            <For each={lines()}>
              {(item) => (
                <>
                  <Show when={hasUnifiedHunk(item.index)}>
                    <DiffUnifiedHunkLine index={item.index} lineNumber={item.lineNumber} diffFile={props.diffFile} />
                  </Show>
                  <DiffUnifiedContentLine index={item.index} lineNumber={item.lineNumber} diffFile={props.diffFile} />
                  <DiffUnifiedWidgetLine index={item.index} lineNumber={item.lineNumber} diffFile={props.diffFile} />
                  <DiffUnifiedExtendLine index={item.index} lineNumber={item.lineNumber} diffFile={props.diffFile} />
                </>
              )}
            </For>
            <Show when={hasUnifiedHunk(props.diffFile.unifiedLineLength)}>
              <DiffUnifiedHunkLine
                index={props.diffFile.unifiedLineLength}
                lineNumber={props.diffFile.unifiedLineLength}
                diffFile={props.diffFile}
              />
            </Show>
          </tbody>
        </table>
      </div>
    </div>
  );
};
