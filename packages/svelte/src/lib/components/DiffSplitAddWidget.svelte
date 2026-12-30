<script lang="ts">
	import { SplitSide, type DiffFile } from '@git-diff-view/core';
	import { addWidgetBGName, addWidgetColorName } from '$lib/utils/color.js';
	import { diffFontSizeName } from '$lib/utils/size.js';

	interface Props {
		index: number;
		side: SplitSide;
		className?: string;
		lineNumber: number;
		diffFile: DiffFile;
		onOpenAddWidget: (lineNumber: number, side: SplitSide) => void;
		onWidgetClick?: (lineNumber: number, side: SplitSide) => void;
	}

	let props: Props = $props();
</script>

<button
	data-add-widget={SplitSide[props.side]}
	class={'diff-add-widget-wrapper diff-add-widget invisible flex cursor-pointer select-none items-center justify-center rounded-md text-[1.2em] transition-transform hover:scale-110 group-hover:visible' +
		(props.className ? ' ' + props.className : '')}
	style={`
		width: calc(var(${diffFontSizeName}) * 1.4);
		height: calc(var(${diffFontSizeName}) * 1.4);
		top: calc(var(${diffFontSizeName}) * 0.1);
		color: var(${addWidgetColorName});
		background-color: var(${addWidgetBGName});
	`}
	onmousedown={(e) => {
		e.stopPropagation();
		props.onOpenAddWidget(props.lineNumber, props.side);
		props.onWidgetClick?.(props.lineNumber, props.side);
	}}
>
	+
</button>
