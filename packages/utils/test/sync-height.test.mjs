import { transformSync } from "@swc/core";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../src/syncHeight.ts", import.meta.url), "utf8");
const { code } = transformSync(source, { jsc: { parser: { syntax: "typescript" } }, module: { type: "commonjs" } });

const setup = () => {
  const operations = [];
  const microtasks = [];
  const observers = [];
  const elementsBySelector = new Map();
  const container = { querySelectorAll: (selector) => elementsBySelector.get(selector) ?? [] };
  class ResizeObserver {
    targets = new Set();

    constructor(callback) {
      this.callback = callback;
      observers.push(this);
    }

    observe(target) {
      this.targets.add(target);
    }

    unobserve(target) {
      this.targets.delete(target);
    }

    resize(...targets) {
      this.callback(targets.map((target) => ({ target })));
    }
  }
  const exports = {};
  runInNewContext(code, {
    exports,
    ResizeObserver,
    queueMicrotask: (cb) => microtasks.push(cb),
  });

  const element = (label, side, height) => {
    const attributes = new Map([["data-side", side]]);
    return {
      isConnected: true,
      naturalHeight: height,
      style: {
        set height(value) {
          operations.push([value === "auto" ? "reset" : "write", label, value]);
        },
      },
      getAttribute: (name) => attributes.get(name),
      setAttribute: (name, value) => attributes.set(name, value),
      removeAttribute: (name) => attributes.delete(name),
      getBoundingClientRect() {
        operations.push(["read", label]);
        return { height: this.naturalHeight };
      },
    };
  };

  const pair = (selector, distinctWrappers = false) => {
    const left = element(`${selector}-left`, "old", 22);
    const right = element(`${selector}-right`, "new", 51);
    const wrappers = distinctWrappers
      ? [element(`${selector}-left-wrapper`, "old", 0), element(`${selector}-right-wrapper`, "new", 0)]
      : [left, right];
    elementsBySelector.set(selector, [left, right]);
    elementsBySelector.set(`${selector}-wrapper`, wrappers);
    const mount = (side) =>
      exports.observeSplitRowHeight(container, selector, distinctWrappers ? `${selector}-wrapper` : undefined, side);
    return { left, right, wrappers, mount };
  };
  return { pair, operations, microtasks, observers };
};

test("batches all resets, reads and writes; measures each row pair once per delivery", () => {
  const { pair, operations, microtasks, observers } = setup();
  const hunk = pair("hunk");
  const extend = pair("extend", true);
  hunk.mount("old");
  extend.mount("old");
  extend.mount("new");

  assert.equal(observers.length, 1);
  assert.equal(observers[0].targets.size, 3);
  assert.equal(operations.length, 0);
  assert.equal(microtasks.length, 1);
  microtasks.shift()();
  assert.deepEqual(
    operations.map(([op]) => op),
    ["reset", "reset", "reset", "reset", "read", "read", "read", "read", "write", "write", "write", "write"]
  );
  assert.equal(extend.wrappers[0].getAttribute("data-sync-height"), "51");
  assert.equal(extend.wrappers[1].getAttribute("data-sync-height"), "51");

  operations.length = 0;
  extend.right.naturalHeight = 17;
  observers[0].resize(extend.left, extend.right);
  assert.equal(microtasks.length, 1);
  microtasks.shift()();
  assert.deepEqual(
    operations.filter(([op]) => op === "read").map(([, el]) => el),
    ["extend-left", "extend-right"]
  );
  assert.equal(extend.wrappers[0].getAttribute("data-sync-height"), "22");
  assert.equal(extend.wrappers[1].getAttribute("data-sync-height"), "22");
});

test("unregisters only the last subscription and skips canceled or detached pairs", () => {
  const { pair, operations, microtasks, observers } = setup();
  const widget = pair("widget", true);
  const cleanupFirst = widget.mount("old");
  const cleanupLast = widget.mount("old");
  cleanupFirst();
  assert.equal(observers[0].targets.has(widget.left), true);
  assert.equal(widget.left.getAttribute("data-observe"), "height");
  microtasks.shift()();
  assert.equal(operations.filter(([op]) => op === "read").length, 2);

  operations.length = 0;
  observers[0].resize(widget.left);
  cleanupLast();
  assert.equal(observers[0].targets.size, 0);
  assert.equal(widget.left.getAttribute("data-observe"), undefined);
  microtasks.shift()();
  assert.equal(operations.length, 0);
  observers[0].resize(widget.left);
  assert.equal(microtasks.length, 0);

  const replacement = pair("replacement", true);
  const cleanupReplacement = replacement.mount("new");
  replacement.wrappers[0].isConnected = false;
  microtasks.shift()();
  assert.equal(operations.length, 0);
  cleanupReplacement();
  assert.equal(observers[0].targets.size, 0);
});
