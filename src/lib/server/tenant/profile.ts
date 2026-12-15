/**
 * The store's business profile: legal name, GST registration, address and
 * contact. Filled in by the merchant's setup wizard, edited later under
 * Settings → Business details, and printed on GST invoices (Phase 2).
 */
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { storeProfiles, type StoreProfile } from '$lib/server/db/schema-store';
import { auditInsert } from '$lib/server/platform-ops/audit';
import {
	gstinProblem,
	isPincode,
	isStateCode,
	normaliseGstin,
	normalisePhone,
	stateName
} from '$lib/tenant/gst';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function getProfile(storeId: string): Promise<StoreProfile | null> {
	const [row] = await db
		.select()
		.from(storeProfiles)
		.where(eq(storeProfiles.storeId, storeId))
		.limit(1);
	return row ?? null;
}

const str = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

// ---------------------------------------------------------------------------
// Business details: legal name and GST
// ---------------------------------------------------------------------------

export type BusinessValues = {
	legalName: string;
	gstRegistered: boolean;
	gstin: string;
	pricesIncludeGst: boolean;
};
export type BusinessErrors = Partial<Record<keyof BusinessValues, string>>;

export function readBusiness(form: FormData) {
	const values: BusinessValues = {
		legalName: str(form, 'legalName'),
		gstRegistered: form.get('gstRegistered') === 'yes',
		gstin: normaliseGstin(str(form, 'gstin')),
		pricesIncludeGst: form.get('pricesIncludeGst') !== 'no'
	};
	const errors: BusinessErrors = {};
	if (values.legalName.length < 2)
		errors.legalName = 'Enter your business’s legal name, as on your PAN or GST certificate.';
	if (values.legalName.length > 120) errors.legalName = 'Keep it under 120 characters.';
	if (values.gstRegistered) {
		const problem = values.gstin ? gstinProblem(values.gstin) : 'Enter your 15-character GSTIN.';
		if (problem) errors.gstin = problem;
	} else {
		values.gstin = '';
	}
	return { values, errors };
}

export async function saveBusiness(storeId: string, actorId: string, v: BusinessValues) {
	const set = {
		legalName: v.legalName,
		gstRegistered: v.gstRegistered,
		gstin: v.gstRegistered ? v.gstin : null,
		pricesIncludeGst: v.pricesIncludeGst,
		updatedAt: new Date()
	};
	await db.batch([
		db
			.insert(storeProfiles)
			.values({ storeId, ...set })
			.onConflictDoUpdate({ target: storeProfiles.storeId, set }),
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId,
			action: 'store.business_updated',
			metadata: { gstRegistered: v.gstRegistered }
		})
	]);
}

// ---------------------------------------------------------------------------
// Address and contact
// ---------------------------------------------------------------------------

export type AddressValues = {
	addressLine1: string;
	addressLine2: string;
	city: string;
	stateCode: string;
	pincode: string;
	phone: string;
	supportEmail: string;
};
export type AddressErrors = Partial<Record<keyof AddressValues, string>>;

/** `gstin` is the saved GSTIN, if any: the address must be in its state. */
export function readAddress(form: FormData, gstin: string | null) {
	const values: AddressValues = {
		addressLine1: str(form, 'addressLine1'),
		addressLine2: str(form, 'addressLine2'),
		city: str(form, 'city'),
		stateCode: str(form, 'stateCode'),
		pincode: str(form, 'pincode').replace(/\s/g, ''),
		phone: str(form, 'phone'),
		supportEmail: str(form, 'supportEmail').toLowerCase()
	};
	const errors: AddressErrors = {};
	if (values.addressLine1.length < 3) errors.addressLine1 = 'Enter the building and street.';
	if (values.city.length < 2) errors.city = 'Enter the city or town.';
	if (!isStateCode(values.stateCode)) errors.stateCode = 'Choose the state.';
	else if (gstin && isStateCode(gstin.slice(0, 2)) && gstin.slice(0, 2) !== values.stateCode)
		errors.stateCode = `Your GSTIN is registered in ${stateName(gstin.slice(0, 2))}. Use the address on your GST registration.`;
	if (!isPincode(values.pincode)) errors.pincode = 'Enter the 6-digit PIN code.';
	const phone = normalisePhone(values.phone);
	if (!phone) errors.phone = 'Enter a 10-digit Indian mobile number.';
	else values.phone = phone;
	if (!EMAIL.test(values.supportEmail)) errors.supportEmail = 'Enter a valid email address.';
	return { values, errors };
}

/** Saves the address. `complete` marks the setup wizard as finished. */
export async function saveAddress(
	storeId: string,
	actorId: string,
	v: AddressValues,
	complete: boolean
) {
	const now = new Date();
	await db.batch([
		db
			.update(storeProfiles)
			.set({
				...v,
				addressLine2: v.addressLine2 || null,
				updatedAt: now,
				...(complete ? { completedAt: now } : {})
			})
			.where(eq(storeProfiles.storeId, storeId)),
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId,
			action: complete ? 'store.setup_completed' : 'store.address_updated'
		})
	]);
}
