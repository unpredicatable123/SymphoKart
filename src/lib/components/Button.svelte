<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes, HTMLAnchorAttributes } from 'svelte/elements';
	import Icon from './Icon.svelte';

	/**
	 * The one button (design.md §6, §11.2): 12px / 600 in the console,
	 * 14px / 600 on large CTAs. Renders an <a> when given href.
	 */
	type Common = {
		variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
		size?: 'sm' | 'md' | 'lg';
		icon?: string;
		trailingIcon?: string;
		block?: boolean;
		loading?: boolean;
		children?: Snippet;
		class?: string;
	};
	type Props = Common &
		((HTMLButtonAttributes & { href?: undefined }) | (HTMLAnchorAttributes & { href: string }));

	let {
		variant = 'primary',
		size = 'md',
		icon,
		trailingIcon,
		block = false,
		loading = false,
		children,
		class: klass = '',
		...rest
	}: Props = $props();

	const base =
		'interactive inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold whitespace-nowrap select-none disabled:pointer-events-none disabled:opacity-50';

	const variants = {
		primary: 'bg-brand text-white hover:bg-brand-mid',
		secondary: 'border border-line bg-surface text-ink hover:bg-surface-2 hover:border-line-2',
		ghost: 'text-ink-soft hover:bg-surface-2 hover:text-ink',
		destructive: 'border border-line bg-surface text-danger-strong hover:bg-danger-faint'
	};

	const sizes = {
		sm: 'h-8 px-3 text-xs',
		md: 'h-9 px-4 text-xs',
		lg: 'h-11 px-5 text-sm'
	};

	const iconSize = $derived(size === 'lg' ? 18 : 16);
	const cls = $derived(
		`${base} ${variants[variant]} ${sizes[size]} ${block ? 'w-full' : ''} ${klass}`
	);
</script>

{#snippet content()}
	{#if loading}
		<Icon name="progress_activity" size={iconSize} class="animate-spin" />
	{:else if icon}
		<Icon name={icon} size={iconSize} />
	{/if}
	{@render children?.()}
	{#if trailingIcon}
		<Icon name={trailingIcon} size={iconSize} />
	{/if}
{/snippet}

{#if rest.href !== undefined}
	<a class={cls} {...rest as HTMLAnchorAttributes}>{@render content()}</a>
{:else}
	<button
		class={cls}
		type="button"
		{...rest as HTMLButtonAttributes}
		disabled={(rest as HTMLButtonAttributes).disabled || loading}
		aria-busy={loading || undefined}
	>
		{@render content()}
	</button>
{/if}
