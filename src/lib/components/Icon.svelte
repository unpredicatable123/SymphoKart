<script lang="ts">
	/** A Material Symbols Outlined icon. Decorative unless given a label. */
	let {
		name,
		size = 18,
		filled = false,
		label,
		class: klass = ''
	}: { name: string; size?: number; filled?: boolean; label?: string; class?: string } = $props();
</script>

<span
	class="material-symbols-outlined {filled ? 'fill-1' : ''} {klass}"
	style="font-size: {size}px; width: {size}px; height: {size}px"
	aria-hidden={label ? undefined : 'true'}
	aria-label={label}
	role={label ? 'img' : undefined}
>
	{name}
</span>
