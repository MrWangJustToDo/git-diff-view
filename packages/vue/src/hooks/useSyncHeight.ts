import { getElementRoot, observeSplitRowHeight } from "@git-diff-view/utils";
import { type Ref, watchPostEffect } from "vue";

import { useDom, useId, useIsMounted } from "../context";

export const useSyncHeight = ({
  selector,
  wrapper,
  side,
  enable,
}: {
  selector: Ref<string>;
  wrapper: Ref<string>;
  side: Ref<string>;
  enable: Ref<boolean>;
}) => {
  const id = useId();

  const dom = useDom();

  const isMounted = useIsMounted();

  watchPostEffect((onCleanup) => {
    if (!isMounted?.value || !enable.value) return;
    const container = getElementRoot(dom?.value).querySelector(`#diff-root${id?.value}`);
    const cleanup = observeSplitRowHeight(container, selector.value, wrapper.value, side.value);
    if (cleanup) onCleanup(cleanup);
  });
};
