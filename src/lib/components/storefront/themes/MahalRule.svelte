<script lang="ts">
	/** Mahal's divider: a gold line either side of a lotus bud. */
	let { class: klass = '' }: { class?: string } = $props();
</script>

<span
	class="flex items-center justify-center gap-3 text-[var(--sf-gold)] {klass}"
	aria-hidden="true"
>
	<span class="h-px w-16 bg-gradient-to-l from-current to-transparent sm:w-28"></span>
	<svg viewBox="0 0 44 22" width="44" height="22" fill="none" stroke="currentColor">
		<path
			d="M22 1Q29 9 22 20Q15 9 22 1ZM22 20Q12 19 9 6Q17 7 20 13M22 20Q32 19 35 6Q27 7 24 13M22 20Q8 22 1 12Q7 10 11 12M22 20Q36 22 43 12Q37 10 33 12"
			stroke-width="1.2"
			stroke-linejoin="round"
		/>
	</svg>
	<span class="h-px w-16 bg-gradient-to-r from-current to-transparent sm:w-28"></span>
</span>
