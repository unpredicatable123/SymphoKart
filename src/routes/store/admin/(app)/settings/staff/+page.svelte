<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { merchantNav } from '$lib/navigation';

	let { data } = $props();
</script>

<PlannedPage
	nav={merchantNav}
	href="/admin/settings/staff"
	consoleName={data.store.name}
	module="Identity"
	description="Give your team their own logins to the store admin."
	points={[
		'Invite staff by email',
		'Choose what each person can see and change',
		'Remove access when someone leaves'
	]}
	rules={['Staff logins only work for this store']}
/>
