<script lang="ts">
	import { untrack } from 'svelte';
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { showToast, type ToastTone } from '$lib/toast.svelte';

	/**
	 * Pops up a toast when a form has done its work.
	 *
	 * - `on`: the page's `form`. Each submit gives a new one, so saving twice
	 *   shows the message twice.
	 * - `param`: for a save that redirects here. The message shows while the
	 *   address has that parameter, which is then removed so a reload is quiet.
	 *   Its value must equal `value`, if given.
	 */
	let {
		message,
		tone = 'success',
		on = undefined,
		param = undefined,
		value = undefined
	}: {
		message: string | null | undefined | false;
		tone?: ToastTone;
		on?: unknown;
		param?: string;
		value?: string;
	} = $props();

	$effect(() => {
		if (param) {
			const url = new URL(page.url);
			const found = url.searchParams.get(param);
			if (found === null || (value !== undefined && found !== value)) return;
			untrack(() => message && showToast(message, tone));
			url.searchParams.delete(param);
			// After this navigation has settled; the router is not ready before that.
			const timer = setTimeout(() => replaceState(url, page.state), 50);
			return () => clearTimeout(timer);
		}
		if (on) untrack(() => message && showToast(message, tone));
	});
</script>
