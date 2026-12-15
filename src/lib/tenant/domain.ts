/**
 * Custom domain rules (Phase 4): which names a merchant may connect, which DNS
 * records they add, and whether the records they have match. Pure, so the
 * settings page, the server and the tests share one set of rules.
 */
import { normaliseHost } from './host';

export const VERIFY_PREFIX = '_symphokart';
export const VERIFY_VALUE_PREFIX = 'symphokart-verify=';

/** Hosts that are never a merchant's own domain. */
const BLOCKED_SUFFIXES = [
	'localhost',
	'vercel.app',
	'vercel.com',
	'vercel-dns.com',
	'symphokart.com',
	'symphozen.com'
];

/**
 * Second-level suffixes where the registrable domain has three labels
 * (mystore.co.in). Used only to suggest A or CNAME; the check accepts either.
 */
const TWO_PART_SUFFIXES = new Set([
	'co.in',
	'net.in',
	'org.in',
	'firm.in',
	'gen.in',
	'ind.in',
	'ac.in',
	'edu.in',
	'res.in',
	'gov.in',
	'co.uk',
	'org.uk',
	'com.au',
	'com.sg',
	'co.nz'
]);

const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** What the merchant typed (a URL, with or without www or a path) → a bare hostname. */
export function cleanDomainInput(input: string): string {
	let h = input.trim().toLowerCase();
	h = h.replace(/^[a-z][a-z0-9+.-]*:\/\//, ''); // scheme
	h = h.replace(/[/?#].*$/, ''); // path, query, fragment
	h = h.replace(/^[^@]*@/, ''); // user info
	return normaliseHost(h);
}

/** A plain-language problem with a domain, or null if it can be connected. */
export function domainProblem(hostname: string, rootDomain: string): string | null {
	const h = hostname;
	const root = normaliseHost(rootDomain);
	if (!h) return 'Enter your domain, for example www.mystore.com.';
	if (h.length > 253) return 'That domain is too long.';
	if (/^[\d.]+$/.test(h) || h.includes(':') || h.startsWith('['))
		return 'Enter a domain name, not an IP address.';
	const labels = h.split('.');
	if (labels.length < 2) return 'Enter the full domain, for example mystore.com.';
	if (!labels.every((l) => LABEL.test(l)))
		return 'Use letters, numbers, hyphens and dots only, for example shop.mystore.com.';
	const tld = labels.at(-1) ?? '';
	if (!/^(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(tld)) return 'That ending is not a domain.';
	if (h.startsWith('*')) return 'Enter one domain, not a wildcard.';
	const blocked = [...BLOCKED_SUFFIXES, ...(root ? [root] : [])];
	if (blocked.some((s) => h === s || h.endsWith('.' + s)))
		return 'Enter a domain you own. Your SymphoKart address already works.';
	return null;
}

/** True when the name is a registrable domain (mystore.com, mystore.co.in), not a subdomain. */
export function isApex(hostname: string): boolean {
	const labels = hostname.split('.');
	if (labels.length === 2) return true;
	if (labels.length === 3) return TWO_PART_SUFFIXES.has(labels.slice(1).join('.'));
	return false;
}

export type DnsTargets = { cname: string; a: string };

export type DnsRecord = {
	type: 'TXT' | 'A' | 'CNAME';
	/** As most DNS panels want it: relative to the domain, @ for the domain itself. */
	name: string;
	/** The full name, for panels that want it. */
	fqdn: string;
	value: string;
	purpose: string;
};

function relativeName(fqdn: string, apex: string): string {
	if (fqdn === apex) return '@';
	return fqdn.endsWith('.' + apex) ? fqdn.slice(0, -(apex.length + 1)) : fqdn;
}

/** The registrable part, for showing names relative to it. */
export function apexOf(hostname: string): string {
	const labels = hostname.split('.');
	for (let n = labels.length; n >= 2; n--) {
		const candidate = labels.slice(labels.length - n).join('.');
		if (isApex(candidate) && n <= 3) return candidate;
	}
	return labels.slice(-2).join('.');
}

/** The records the merchant adds at their DNS provider. */
export function requiredRecords(hostname: string, token: string, t: DnsTargets): DnsRecord[] {
	const apex = apexOf(hostname);
	const verify = `${VERIFY_PREFIX}.${hostname}`;
	const pointing: DnsRecord = isApex(hostname)
		? {
				type: 'A',
				name: '@',
				fqdn: hostname,
				value: t.a,
				purpose: 'Sends visitors to your store'
			}
		: {
				type: 'CNAME',
				name: relativeName(hostname, apex),
				fqdn: hostname,
				value: t.cname,
				purpose: 'Sends visitors to your store'
			};
	return [
		{
			type: 'TXT',
			name: relativeName(verify, apex),
			fqdn: verify,
			value: VERIFY_VALUE_PREFIX + token,
			purpose: 'Proves you own the domain'
		},
		pointing
	];
}

/** TXT answers come back as chunks per record; a record matches when its joined text is ours. */
export function txtMatches(records: string[][], token: string): boolean {
	const want = VERIFY_VALUE_PREFIX + token;
	return records.some((chunks) => chunks.join('').trim() === want);
}

const bare = (s: string) => s.trim().toLowerCase().replace(/\.$/, '');

/**
 * The domain points at SymphoKart when its CNAME is our target, or (for a
 * main domain, or a provider that flattens CNAMEs) its A records include ours.
 */
export function pointsAtUs(answer: { cname: string[]; a: string[] }, t: DnsTargets): boolean {
	if (answer.cname.some((c) => bare(c) === bare(t.cname))) return true;
	return answer.a.includes(t.a);
}

/** The www form of a main domain, which SymphoKart redirects to it. */
export function wwwAlias(hostname: string): string | null {
	return isApex(hostname) ? `www.${hostname}` : null;
}
