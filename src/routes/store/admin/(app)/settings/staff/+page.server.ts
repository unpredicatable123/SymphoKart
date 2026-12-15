import { fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import {
	changeStaffRole,
	disableStaff,
	enableStaff,
	inviteStaff,
	listTeam,
	MAX_STAFF,
	readStaffForm,
	resendStaffInvite,
	type MemberResult
} from '$lib/server/identity/staff';
import { can, isStaffRole } from '$lib/identity/merchant-access';
import type { Actions, PageServerLoad, RequestEvent } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async ({ locals }) => {
	const { store } = requireMerchant(locals);
	return { team: await listTeam(store.id), maxStaff: MAX_STAFF };
};

/** The hook already keeps staff off this page; each action checks again. */
function owner(locals: App.Locals) {
	const { store, user } = requireMerchant(locals);
	if (!can(user.access, 'staff.manage')) return null;
	return { store, actor: { id: user.id, name: user.name } };
}

async function memberAction(
	event: RequestEvent,
	run: (
		ctx: NonNullable<ReturnType<typeof owner>>,
		memberId: string,
		form: FormData
	) => Promise<MemberResult>,
	done: string
) {
	const ctx = owner(event.locals);
	if (!ctx) return fail(403, { message: 'Only the store owner can manage staff.' });
	const form = await event.request.formData();
	const memberId = String(form.get('memberId') ?? '');
	if (!UUID.test(memberId)) return fail(400, { message: 'That team member was not found.' });
	const result = await run(ctx, memberId, form);
	if (!result.ok) return fail(400, { message: result.message });
	return { done, memberId, delivery: result.delivery ?? null };
}

export const actions: Actions = {
	invite: async ({ locals, request, url }) => {
		const ctx = owner(locals);
		if (!ctx) return fail(403, { message: 'Only the store owner can manage staff.' });
		const { values, errors } = readStaffForm(await request.formData(), isStaffRole);
		if (errors) return fail(400, { values, errors });

		const result = await inviteStaff(ctx.store, ctx.actor, values, url);
		if (!result.ok) {
			return fail(400, {
				values,
				errors: result.field ? { [result.field]: result.message } : {},
				message: result.field ? undefined : result.message
			});
		}
		return { done: 'invited', invitedName: values.name, delivery: result.delivery };
	},

	role: (event) =>
		memberAction(
			event,
			(ctx, id, form) => {
				const role = form.get('role');
				if (!isStaffRole(role)) return Promise.resolve({ ok: false, message: 'Choose a role.' });
				return changeStaffRole(ctx.store.id, ctx.actor, id, role);
			},
			'role'
		),

	disable: (event) =>
		memberAction(event, (ctx, id) => disableStaff(ctx.store.id, ctx.actor, id), 'disabled'),

	enable: (event) =>
		memberAction(event, (ctx, id) => enableStaff(ctx.store, ctx.actor, id, event.url), 'enabled'),

	resend: (event) =>
		memberAction(
			event,
			(ctx, id) => resendStaffInvite(ctx.store, ctx.actor, id, event.url),
			'resent'
		)
};
