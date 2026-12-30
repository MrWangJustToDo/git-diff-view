import { getDom } from '$lib/context/dom.js';
import { getId } from '$lib/context/id.js';
import { getElementRoot } from '$lib/utils/dom.js';
import { observeSplitRowHeight } from '$lib/utils/syncHeight.js';

import { useIsMounted } from './useIsMounted.svelte.js';

export const useSyncHeight = ({
	selector,
	wrapper,
	side,
	enable
}: {
	selector: () => string;
	wrapper: () => string;
	side: () => string;
	enable: () => boolean;
}) => {
	const id = $derived.by(getId());

	const dom = $derived.by(getDom());

	const isMounted = $derived.by(useIsMounted());

	$effect(() => {
		if (!isMounted || !enable()) return;
		const container = getElementRoot(dom).querySelector(`#diff-root${id}`);
		return observeSplitRowHeight(container, selector(), wrapper(), side());
	});
};
