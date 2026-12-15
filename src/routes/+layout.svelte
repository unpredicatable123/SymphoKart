<script lang="ts">
	import './layout.css';
	import { onNavigate } from '$app/navigation';

	let { children } = $props();

	// Page change: the old page fades, the new one rises (design.md §7.2).
	onNavigate((navigation) => {
		if (!document.startViewTransition) return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});
</script>

{@render children()}
