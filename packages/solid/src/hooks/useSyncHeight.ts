import { getElementRoot, observeSplitRowHeight } from "@git-diff-view/utils";
import { createEffect, onCleanup, type Accessor } from "solid-js";

import { useDom } from "./useDom";
import { useId } from "./useId";
import { useIsMounted } from "./useIsMounted";

export const useSyncHeight = ({
  selector,
  wrapper,
  side,
  enable,
}: {
  selector: Accessor<string>;
  wrapper: Accessor<string>;
  side: Accessor<string>;
  enable: Accessor<boolean>;
}) => {
  const id = useId();

  const dom = useDom();

  const isMounted = useIsMounted();

  createEffect(() => {
    if (!isMounted() || !enable()) return;
    const root = getElementRoot(dom());
    const rootSelector = `#diff-root${id()}`;
    const rowSelector = selector();
    const wrapperSelector = wrapper();
    const targetSide = side();

    // The opposite table may still be inserting its rows in this update.
    let canceled = false;
    let cleanup: (() => void) | undefined;
    queueMicrotask(() => {
      if (!canceled)
        cleanup = observeSplitRowHeight(root.querySelector(rootSelector), rowSelector, wrapperSelector, targetSide);
    });
    onCleanup(() => {
      canceled = true;
      cleanup?.();
    });
  });
};
