<script lang="ts">
	import { SplitSide, type DiffFile, type DiffSplitContentLineItem } from '@git-diff-view/core';
	import { getDiffIdFromElement, removeAllSelection } from '$lib/utils/dom.js';

	import DiffSplitContentLine from './DiffSplitContentLineNormal.svelte';
	import DiffSplitExtendLine from './DiffSplitExtendLineNormal.svelte';
	import DiffSplitHunkLine from './DiffSplitHunkLineNormal.svelte';
	import DiffSplitWidgetLine from './DiffSplitWidgetLineNormal.svelte';
	import { hasVisibleSplitHunk } from './hunkVisibility.js';
	import { createSubscriber } from 'svelte/reactivity';

	interface Props {
		side: SplitSide;
		diffFile: DiffFile;
		lines: readonly DiffSplitContentLineItem[];
		onSelect?: (side?: SplitSide) => void;
		selectState: { current?: SplitSide };
	}

	let props: Props = $props();

	const className = $derived.by(() =>
		props.side === SplitSide.new ? 'new-diff-table' : 'old-diff-table'
	);

	const subscribeToDiffFile = $derived(createSubscriber(props.diffFile.subscribe));

	const isHunkVisible = $derived.by(() => {
		subscribeToDiffFile();
		return (index: number) => hasVisibleSplitHunk(props.diffFile, index);
	});

	const selectState = props.selectState;

	const onMouseDown = (e: MouseEvent) => {
		let ele = e.target as HTMLElement | null;

		// Clicking inside an editable widget field must not clear the text selection
		const isEditable =
			!!ele &&
			ele instanceof Element &&
			!!ele.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])');

		if (ele && ele?.nodeName === 'BUTTON') {
			if (!isEditable) removeAllSelection();
			return;
		}

		const id = getDiffIdFromElement(ele as HTMLElement);

		if (id && id !== `diff-root${props.diffFile.getId()}`) {
			return;
		}

		while (ele && ele instanceof HTMLElement) {
			const state = ele.getAttribute('data-state');
			if (state) {
				if (state === 'extend' || state === 'hunk' || state === 'widget') {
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
</script>

<table
	class={`${className} w-full border-collapse border-spacing-0`}
	data-mode={SplitSide[props.side]}
>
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
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<tbody class="diff-table-body leading-[1.6]" onmousedown={onMouseDown}>
		{#each props.lines as item}
			{#if isHunkVisible(item.index)}
				<DiffSplitHunkLine
					index={item.index}
					side={props.side}
					lineNumber={item.lineNumber}
					diffFile={props.diffFile}
				/>
			{/if}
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
		{/each}
		{#if isHunkVisible(props.diffFile.splitLineLength)}
			<DiffSplitHunkLine
				side={props.side}
				index={props.diffFile.splitLineLength}
				lineNumber={props.diffFile.splitLineLength}
				diffFile={props.diffFile}
			/>
		{/if}
	</tbody>
</table>
