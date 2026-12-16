<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * A palace arch: a scalloped head over straight sides, with two gold lines
	 * around it. Give it a width and a height. The head always takes 42% of the
	 * width, so the arch keeps its proportions, and whatever is inside fills it
	 * from edge to edge.
	 */
	let { children, class: klass = '' }: { children?: Snippet; class?: string } = $props();
</script>

<span class="arch {klass}">
	<span class="arch-l arch-1"></span>
	<span class="arch-l arch-2"></span>
	<span class="arch-l arch-3"></span>
	<span class="arch-l arch-4">{@render children?.()}</span>
</span>

<style>
	.arch {
		position: relative;
		display: block;
		container-type: inline-size;
	}
	.arch-l {
		--i: 0px;
		--head: calc((100cqw - 2 * var(--i)) * 0.42);
		--shape: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 84' preserveAspectRatio='none'%3E%3Cpath d='M0 84V64Q0 41 20 39Q22 21 48 19Q52 8 78 8Q93 8 100 0Q107 8 122 8Q148 8 152 19Q178 21 180 39Q200 41 200 64V84Z'/%3E%3C/svg%3E");
		position: absolute;
		inset: var(--i) var(--i) 0;
		overflow: hidden;
		mask:
			var(--shape) top / 100% var(--head) no-repeat,
			linear-gradient(#000 0 0) bottom / 100% calc(100% - var(--head) + 1px) no-repeat;
	}
	.arch-1 {
		background: var(--sf-gold);
	}
	.arch-2 {
		--i: 2px;
		background: var(--color-brand-deep);
	}
	.arch-3 {
		--i: max(5px, 2.2cqw);
		background: var(--sf-gold);
	}
	.arch-4 {
		--i: calc(max(5px, 2.2cqw) + 1px);
		background: radial-gradient(
			ellipse at 50% 12%,
			var(--color-brand),
			var(--color-brand-deep) 75%
		);
	}
</style>
