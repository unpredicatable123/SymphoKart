/**
 * SymphoKart's own business details (Billing → Billing settings): printed on
 * every invoice, and the UPI ID merchants pay their subscription to.
 */
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { billingSettings, type BillingSettings } from '$lib/server/db/schema';
import { audit } from '$lib/server/platform-ops/audit';
import { gstinProblem, isPincode, isStateCode, normaliseGstin, stateName } from '$lib/tenant/gst';

const FIELDS = [
	'legalName',
	'gstin',
	'address',
	'city',
	'pincode',
	'stateCode',
	'sacCode',
	'upiId',
	'upiName'
] as const;

export type SettingsField = (typeof FIELDS)[number];
export type SettingsValues = Record<SettingsField, string>;
export type SettingsErrors = Partial<Record<SettingsField, string>>;

const EMPTY: SettingsValues = Object.fromEntries(FIELDS.map((f) => [f, ''])) as SettingsValues;

export async function getBillingSettings(): Promise<
	SettingsValues & Pick<BillingSettings, 'updatedAt' | 'updatedByPlatformUserId'>
> {
	const [row] = await db.select().from(billingSettings).where(eq(billingSettings.id, 1)).limit(1);
	return row ?? { ...EMPTY, updatedAt: new Date(0), updatedByPlatformUserId: null };
}

/** What invoices still need. Empty when the details are complete. */
export function missingForInvoices(s: SettingsValues): string[] {
	const labels: [SettingsField, string][] = [
		['legalName', 'Legal name'],
		['gstin', 'GSTIN'],
		['address', 'Address'],
		['city', 'City'],
		['pincode', 'PIN code'],
		['stateCode', 'State'],
		['sacCode', 'SAC code']
	];
	return labels.filter(([f]) => !s[f]).map(([, label]) => label);
}

const UPI_ID = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,63}$/;

export function parseSettingsForm(form: FormData) {
	const values = Object.fromEntries(
		FIELDS.map((f) => [f, String(form.get(f) ?? '').trim()])
	) as SettingsValues;
	values.gstin = normaliseGstin(values.gstin);
	values.address = values.address.replace(/\r\n/g, '\n');

	const errors: SettingsErrors = {};
	if (values.legalName.length < 2) errors.legalName = 'Enter SymphoKart’s registered legal name.';
	if (values.legalName.length > 120) errors.legalName = 'Keep it under 120 characters.';
	if (values.stateCode && !isStateCode(values.stateCode)) errors.stateCode = 'Choose a state.';
	if (values.gstin) {
		const problem =
			gstinProblem(values.gstin) ??
			(values.stateCode && values.gstin.slice(0, 2) !== values.stateCode
				? `This GSTIN is registered in ${stateName(values.gstin.slice(0, 2))}, not the state chosen below.`
				: null);
		if (problem) errors.gstin = problem;
	}
	if (values.address.length > 300) errors.address = 'Keep the address under 300 characters.';
	if (values.city.length > 60) errors.city = 'Keep the city under 60 characters.';
	if (values.pincode && !isPincode(values.pincode))
		errors.pincode = 'A PIN code is 6 digits, not starting with 0.';
	if (values.sacCode && !/^99\d{4}$/.test(values.sacCode))
		errors.sacCode = 'A SAC code is 6 digits starting with 99, like 998315.';
	if (values.upiId && !UPI_ID.test(values.upiId))
		errors.upiId = 'A UPI ID looks like name@bank, e.g. symphokart@okhdfcbank.';
	if (values.upiName.length > 50) errors.upiName = 'Keep the name under 50 characters.';
	return { values, errors };
}

export async function saveBillingSettings(values: SettingsValues, actorId: string) {
	const before = await getBillingSettings();
	const changed = FIELDS.filter((f) => before[f] !== values[f]);
	if (!changed.length) return;
	const row = { ...values, updatedAt: new Date(), updatedByPlatformUserId: actorId };
	await db
		.insert(billingSettings)
		.values({ id: 1, ...row })
		.onConflictDoUpdate({ target: billingSettings.id, set: row });
	// Field names only: the values are on the settings page itself.
	await audit({
		actorType: 'platform',
		actorId,
		action: 'billing.settings_updated',
		metadata: { changed }
	});
}
