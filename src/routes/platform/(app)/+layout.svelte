<script lang="ts">
	import ConsoleShell from '$lib/components/ConsoleShell.svelte';
	import { platformNav } from '$lib/navigation';

	let { data, children } = $props();
</script>

<ConsoleShell
	nav={platformNav}
	logoSubtitle="Sympho Admin"
	user={data.user}
	logoutAction="/logout"
	accountHref="/account"
	groupLabels={false}
>
	{@render children()}
</ConsoleShell>
