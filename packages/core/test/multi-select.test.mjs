/* global globalThis */
import { DiffFile, DiffMultiSelectManager, getSplitContentLines, getUnifiedContentLine } from "@git-diff-view/core";
import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout } from "node:timers/promises";

const selected = "diff-multi-select-active";

// Only the DOM contracts used by the manager and the two visual updaters.
function element(tag, attrs = {}, children = []) {
  const [attr, ...classes] = (attrs.class ?? "").split(/\s+/).filter(Boolean);
  const classList = new Set(attr ? [attr, ...classes] : []);
  const matches = (selector) => {
    if (selector.startsWith(".")) return classList.has(selector.slice(1));
    const [, requiredTag, name, value] = /^(\w*)\[([\w-]+)(?:="([\w-]+)")?\]$/.exec(selector) ?? [];
    return name
      ? (!requiredTag || tag === requiredTag) && name in attrs && (value === undefined || attrs[name] === value)
      : tag === selector;
  };
  const node = {
    children,
    parentElement: null,
    classList: {
      add: (name) => classList.add(name),
      remove: (name) => classList.delete(name),
      has: (name) => classList.has(name),
    },
    getAttribute: (name) => attrs[name] ?? null,
    closest: (selector) => (matches(selector) ? node : (node.parentElement?.closest(selector) ?? null)),
    querySelectorAll: (selector) =>
      node.children.flatMap((child) => [child.pick(selector), ...child.querySelectorAll(selector)].filter(Boolean)),
    querySelector: (selector) => node.querySelectorAll(selector)[0] ?? null,
    pick: (selector) => (matches(selector) ? node : null),
  };
  for (const child of children) child.parentElement = node;
  return node;
}

function fixture(t, mode) {
  const file = new DiffFile("a", "one\ntwo\nold\nfour\nfive\n", "a", "one\ntwo\nnew\nfour\nfive\n", [
    "--- a/a\n+++ b/a\n@@ -2,3 +2,3 @@\n two\n-old\n+new\n four\n",
  ]);
  file.initRaw();
  file.buildSplitDiffLines();
  file.buildUnifiedDiffLines();
  const isUnifiedMode = mode === "unified";
  file.onAllExpand(isUnifiedMode ? "unified" : "split");

  const targets = new Map();
  const render = () => {
    targets.clear();
    const cells = (side, number) => {
      const span = element("span", number === undefined ? {} : { "data-line-num": `${number}` });
      const td = element("td", { class: `diff-line-${side}-num`, "data-side": side }, [span]);
      if (number !== undefined) targets.set(`${side}:${number}`, span);
      return [td, element("td", { class: `diff-line-${side}-content`, "data-side": side })];
    };
    const splitRow = (n, side, line) => element("tr", { "data-line": `${n}`, "data-side": side }, cells(side, line));
    const rows = isUnifiedMode
      ? getUnifiedContentLine(file).map(({ lineNumber, unifiedLine }) => {
          const { oldLineNumber, newLineNumber } = unifiedLine;
          const spans = [];
          for (const [side, number] of [
            ["old", oldLineNumber],
            ["new", newLineNumber],
          ]) {
            if (number == null) continue;
            const span = element("span", { [`data-line-${side}-num`]: `${number}` });
            targets.set(`${side}:${number}`, span);
            spans.push(span);
          }
          return element("tr", { "data-line": `${lineNumber}` }, [
            element("td", { class: "diff-line-num" }, spans),
            element("td", { class: "diff-line-content" }),
          ]);
        })
      : getSplitContentLines(file).flatMap(({ lineNumber, splitLine: { left, right } }) =>
          mode === "wrap"
            ? [
                element("tr", { "data-line": `${lineNumber}` }, [
                  ...cells("old", left?.lineNumber),
                  ...cells("new", right?.lineNumber),
                ]),
              ]
            : [splitRow(lineNumber, "old", left?.lineNumber), splitRow(lineNumber, "new", right?.lineNumber)]
        );
    root.children = rows;
    for (const row of rows) row.parentElement = root;
  };
  const root = element("div", { id: `diff-root${file.getId()}`, class: "diff-view-wrapper" });
  const container = element("div", {}, [root]);
  const listeners = new Map();
  container.addEventListener = (event, fn) => listeners.set(event, fn);
  container.removeEventListener = (event) => listeners.delete(event);
  let scans = 0;
  const query = container.querySelectorAll;
  container.querySelectorAll = (selector) => {
    if (selector === "tr[data-line]") scans++;
    return query(selector);
  };
  const doc = new EventTarget();
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: doc });
  const changes = [];
  const completed = [];
  const manager = new DiffMultiSelectManager(container, file, {
    isUnifiedMode,
    onSelectionChange: (range, state) => changes.push(structuredClone({ range, state })),
    onSelectionComplete: (result) => completed.push(result),
  });
  t.after(() => {
    manager.destroy();
    if (previousDocument) Object.defineProperty(globalThis, "document", previousDocument);
    else delete globalThis.document;
  });
  render();
  return {
    file,
    manager,
    render,
    changes,
    completed,
    scans: () => scans,
    mouse: (event, number) => {
      const target = targets.get(`new:${number}`);
      assert.ok(target, `missing line ${number}`);
      listeners.get(event)({ target });
    },
    selected: (number, name = selected) => targets.get(`new:${number}`).parentElement.classList.has(name),
    mouseup: () => doc.dispatchEvent(new Event("mouseup")),
  };
}

for (const mode of ["split", "wrap", "unified"]) {
  test(`${mode}: repeated drag ranges retain callbacks, preselection and reverse selection`, (t) => {
    const f = fixture(t, mode);
    f.manager.setPreselectedLines({ new: [5] });
    f.manager.updateOptions({
      scopeToHunk: (range) => ({ ...range, endLineNumber: Math.max(2, range.endLineNumber) }),
    });
    const start = f.scans();
    f.mouse("mousedown", 4);
    f.mouse("mouseover", 2);
    for (let i = 0; i < 20; i++) f.mouse("mouseover", i % 2 ? 1 : 2);
    assert.equal(f.scans() - start, 2);
    assert.equal(f.changes.length, 22);
    assert.deepEqual(f.changes.at(-1).range, { side: "new", startLineNumber: 4, endLineNumber: 2 });
    assert.ok(f.changes.at(-1).state.isSelecting);
    assert.deepEqual(
      [1, 2, 3, 4, 5].map((n) => f.selected(n)),
      [false, true, true, true, true]
    );
    f.mouseup();
    assert.equal(f.completed.length, 1);
    assert.deepEqual(f.completed[0].range, { side: "new", startLineNumber: 2, endLineNumber: 4 });
    assert.deepEqual(
      f.completed[0].lines.map((line) => line.lineNumber),
      [2, 3, 4]
    );
  });

  test(`${mode}: diff notifications and style options invalidate the fast path`, async (t) => {
    const f = fixture(t, mode);
    f.mouse("mousedown", 3);
    f.render();
    f.file.notifyAll();
    assert.equal(f.selected(3), false);
    f.mouse("mouseover", 3);
    assert.ok(f.selected(3));

    f.render();
    await setTimeout(25); // The existing diff notification refreshes the replacement DOM.
    assert.ok(f.selected(3));
    const scans = f.scans();
    f.mouse("mouseover", 3);
    assert.equal(f.scans(), scans);

    f.manager.updateOptions({ selectedClassName: "custom-selection" });
    f.mouse("mouseover", 3);
    assert.equal(f.scans(), scans + 1);
    assert.ok(f.selected(3, "custom-selection"));
  });
}

test("an onSelectionChange mutation cannot change the last painted range", (t) => {
  const f = fixture(t, "split");
  f.manager.updateOptions({
    onSelectionChange: (range) => {
      if (range) range.endLineNumber = 4;
    },
  });
  f.mouse("mousedown", 2);
  assert.equal(f.selected(4), false);
  f.mouse("mouseover", 4);
  assert.ok(f.selected(4));
});
