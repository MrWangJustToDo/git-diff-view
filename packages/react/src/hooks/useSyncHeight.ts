import { getElementRoot, observeSplitRowHeight } from "@git-diff-view/utils";
import { useEffect } from "react";

import { useDiffViewContext } from "../components/DiffViewContext";

export const useSyncHeight = ({
  selector,
  wrapper,
  side,
  enable,
}: {
  selector: string;
  wrapper?: string;
  side: string;
  enable: boolean;
}) => {
  const { useDiffContext } = useDiffViewContext();

  const { id, mounted, dom } = useDiffContext.useShallowStableSelector((s) => ({
    id: s.id,
    mounted: s.mounted,
    dom: s.dom,
  }));

  useEffect(() => {
    if (!enable) return;
    const container = getElementRoot(dom as HTMLDivElement).querySelector(`#diff-root${id}`);
    return observeSplitRowHeight(container, selector, wrapper, side);
  }, [selector, enable, side, id, wrapper, mounted, dom]);
};
