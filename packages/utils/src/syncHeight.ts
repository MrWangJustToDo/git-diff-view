interface HeightSync {
  elements: readonly [HTMLElement, HTMLElement];
  wrappers: readonly [HTMLElement, HTMLElement];
}

const pendingSyncs = new Set<HeightSync>();
const syncsByTarget = new WeakMap<Element, Set<HeightSync>>();
let syncScheduled = false;
let observer: ResizeObserver | undefined;

const flushHeightSyncs = () => {
  syncScheduled = false;
  const pairs = new Map<HTMLElement, HeightSync>();

  // Both sides can subscribe to the same row pair. They clean up independently
  // but only need one measurement in a batch.
  for (const sync of pendingSyncs) {
    if (sync.elements.every((el) => el.isConnected) && sync.wrappers.every((el) => el.isConnected)) {
      pairs.set(sync.elements[0], sync);
    }
  }
  pendingSyncs.clear();

  // Keep the height resets and writes on either side of the layout reads.
  for (const { elements } of pairs.values()) {
    for (const element of elements) element.style.height = "auto";
  }
  const heights = Array.from(pairs.values(), ({ elements: [left, right], wrappers }) => ({
    height: Math.max(left.getBoundingClientRect().height, right.getBoundingClientRect().height),
    wrappers,
  }));
  for (const { height, wrappers } of heights) {
    for (const wrapper of wrappers) {
      wrapper.style.height = `${height}px`;
      wrapper.setAttribute("data-sync-height", String(height));
    }
  }
};

const scheduleHeightSync = (sync: HeightSync) => {
  pendingSyncs.add(sync);
  if (!syncScheduled) {
    syncScheduled = true;
    queueMicrotask(flushHeightSyncs);
  }
};

export const observeSplitRowHeight = (
  container: Element | null,
  selector: string,
  wrapper: string | undefined,
  side: string
): (() => void) | undefined => {
  if (!container) return;

  const elements = container.querySelectorAll<HTMLElement>(selector);
  const wrappers = wrapper ? container.querySelectorAll<HTMLElement>(wrapper) : elements;
  if (elements.length !== 2 || wrappers.length !== 2) return;

  const sync: HeightSync = {
    elements: [elements[0], elements[1]],
    wrappers: [wrappers[0], wrappers[1]],
  };
  const target = elements[0].getAttribute("data-side") === side ? elements[0] : elements[1];
  const heightObserver = (observer ??= new ResizeObserver((entries) => {
    for (const { target } of entries) syncsByTarget.get(target)?.forEach(scheduleHeightSync);
  }));

  let subscriptions = syncsByTarget.get(target);
  if (!subscriptions) {
    subscriptions = new Set();
    syncsByTarget.set(target, subscriptions);
    heightObserver.observe(target);
    target.setAttribute("data-observe", "height");
  }
  const targetSyncs = subscriptions;
  targetSyncs.add(sync);
  scheduleHeightSync(sync);

  return () => {
    pendingSyncs.delete(sync);
    targetSyncs.delete(sync);
    if (targetSyncs.size === 0) {
      heightObserver.unobserve(target);
      syncsByTarget.delete(target);
      target.removeAttribute("data-observe");
    }
  };
};
