<script lang="ts">
	import { cubicOut } from 'svelte/easing';
	import { fade, fly } from 'svelte/transition';
	import { flip } from 'svelte/animate';
	import { dismissToast, toasts, type Toast } from '$lib/toast.svelte';
	import Icon from './Icon.svelte';

	/**
	 * Where toasts appear: bottom right, or across the bottom on a phone. The
	 * region is always on the page, so screen readers announce what is added.
	 */
	const STYLE = {
		success: {
			box: 'bg-brand-soft text-brand-ink border-brand/25',
			rail: 'bg-brand',
			icon: 'check_circle'
		},
		info: { box: 'bg-surface-3 text-ink border-line-2', rail: 'bg-info', icon: 'info' },
		warning: {
			box: 'bg-warning-container text-warn-ink border-warning/30',
			rail: 'bg-warning',
			icon: 'warning'
		}
	} as const;

	/** Longer messages stay longer. */
	const stay = (t: Toast) => Math.min(9000, 4000 + t.message.length * 45);

	/** Leaves after its time, which waits while it is pointed at or focused. */
	function timed(node: HTMLElement, toast: Toast) {
		let left = stay(toast);
		let started = 0;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const run = () => {
			clearTimeout(timer);
			started = Date.now();
			timer = setTimeout(() => dismissToast(toast.id), left);
		};
		const hold = () => {
			clearTimeout(timer);
			left = Math.max(1200, left - (Date.now() - started));
		};
		run();
		node.addEventListener('pointerenter', hold);
		node.addEventListener('pointerleave', run);
		node.addEventListener('focusin', hold);
		node.addEventListener('focusout', run);
		return { destroy: () => clearTimeout(timer) };
	}

	const still =
		typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
</script>

<div
	class="toaster pointer-events-none fixed inset-x-4 bottom-4 z-[80] flex flex-col items-stretch gap-2.5 sm:right-6 sm:bottom-6 sm:left-auto sm:w-96"
	role="status"
	aria-live="polite"
	aria-atomic="false"
>
	{#each toasts.list as t (t.id)}
		{@const s = STYLE[t.tone]}
		<div
			class="pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-xl border py-3 pr-2 pl-5 text-sm shadow-lg {s.box}"
			use:timed={t}
			in:fly={{ y: still ? 0 : 16, duration: still ? 0 : 260, easing: cubicOut }}
			out:fade={{ duration: 140 }}
			animate:flip={{ duration: still ? 0 : 220, easing: cubicOut }}
		>
			<span class="absolute inset-y-0 left-0 w-1 {s.rail}" aria-hidden="true"></span>
			<Icon name={s.icon} size={20} class="mt-px shrink-0" />
			<p class="min-w-0 flex-1 leading-relaxed font-medium break-words">{t.message}</p>
			<button
				type="button"
				class="interactive grid size-7 shrink-0 place-items-center rounded-lg hover:bg-ink/8"
				aria-label="Close message"
				onclick={() => dismissToast(t.id)}
			>
				<Icon name="close" size={17} />
			</button>
		</div>
	{/each}
</div>

<style>
	/* Page changes cross-fade; a toast stays put above them. */
	.toaster {
		view-transition-name: toaster;
	}
	@media print {
		.toaster {
			display: none;
		}
	}
</style>
