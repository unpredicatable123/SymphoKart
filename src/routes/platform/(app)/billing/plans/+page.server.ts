import { fail } from '@sveltejs/kit';
import { requirePlatformUser } from '$lib/server/identity/guards';
import {
	createPlan,
	deletePlan,
	listPlans,
	parsePlanForm,
	PlanError,
	setPlanActive,
	updatePlan
} from '$lib/server/billing/plans';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({ plans: await listPlans() });

/** Runs a one-click row action; a PlanError becomes a message on that row. */
async function rowAction(id: string, run: () => Promise<void>, done: string) {
	try {
		await run();
		return { form: 'row' as const, id, ok: true as const, message: done };
	} catch (err) {
		if (err instanceof PlanError)
			return fail(400, { form: 'row' as const, id, ok: false as const, message: err.message });
		throw err;
	}
}

export const actions: Actions = {
	create: async ({ locals, request }) => {
		const user = requirePlatformUser(locals);
		const { values, errors, input } = parsePlanForm(await request.formData());
		if (!input) return fail(400, { form: 'create' as const, values, errors });
		try {
			await createPlan(input, user.id);
		} catch (err) {
			if (err instanceof PlanError)
				return fail(400, { form: 'create' as const, values, errors: { name: err.message } });
			throw err;
		}
		return { form: 'create' as const, ok: true, message: `Added “${input.name}”.` };
	},

	update: async ({ locals, request }) => {
		const user = requirePlatformUser(locals);
		const data = await request.formData();
		const id = String(data.get('id') ?? '');
		const { values, errors, input } = parsePlanForm(data);
		if (!input) return fail(400, { form: 'update' as const, id, values, errors });
		try {
			await updatePlan(id, input, user.id);
		} catch (err) {
			if (err instanceof PlanError)
				return fail(400, { form: 'update' as const, id, values, errors: { name: err.message } });
			throw err;
		}
		return { form: 'row' as const, id, ok: true as const, message: 'Saved.' };
	},

	retire: async ({ locals, request }) => {
		const user = requirePlatformUser(locals);
		const id = String((await request.formData()).get('id') ?? '');
		return rowAction(
			id,
			() => setPlanActive(id, false, user.id),
			'Stopped offering: new merchants can no longer choose this plan.'
		);
	},

	restore: async ({ locals, request }) => {
		const user = requirePlatformUser(locals);
		const id = String((await request.formData()).get('id') ?? '');
		return rowAction(id, () => setPlanActive(id, true, user.id), 'Offered again.');
	},

	delete: async ({ locals, request }) => {
		const user = requirePlatformUser(locals);
		const id = String((await request.formData()).get('id') ?? '');
		return rowAction(id, () => deletePlan(id, user.id), 'Deleted.');
	}
};
