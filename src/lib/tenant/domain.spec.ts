import { describe, expect, it } from 'vitest';
import {
	apexOf,
	cleanDomainInput,
	domainProblem,
	isApex,
	pointsAtUs,
	requiredRecords,
	txtMatches,
	wwwAlias,
	type DnsRecord
} from './domain';

const ROOT = 'symphokart.com';
const T = { cname: 'cname.vercel-dns.com', a: '76.76.21.21' };

describe('cleanDomainInput', () => {
	it('strips schemes, paths, ports and case', () => {
		expect(cleanDomainInput(' https://WWW.MyStore.com/shop?x=1 ')).toBe('www.mystore.com');
		expect(cleanDomainInput('mystore.co.in:443')).toBe('mystore.co.in');
		expect(cleanDomainInput('mystore.com.')).toBe('mystore.com');
	});
});

describe('domainProblem', () => {
	it('accepts real domains', () => {
		expect(domainProblem('mystore.com', ROOT)).toBeNull();
		expect(domainProblem('shop.mystore.co.in', ROOT)).toBeNull();
		expect(domainProblem('xn--h2brj9c.xn--h2brj9c', ROOT)).toBeNull();
	});

	it('refuses IPs, single labels and bad characters', () => {
		expect(domainProblem('', ROOT)).toMatch(/Enter your domain/);
		expect(domainProblem('192.168.1.1', ROOT)).toMatch(/IP address/);
		expect(domainProblem('mystore', ROOT)).toMatch(/full domain/);
		expect(domainProblem('my_store.com', ROOT)).toMatch(/letters, numbers/);
		expect(domainProblem('-bad.com', ROOT)).toMatch(/letters, numbers/);
		expect(domainProblem('mystore.c0m', ROOT)).toMatch(/not a domain/);
	});

	it('refuses SymphoKart, Vercel and local names', () => {
		expect(domainProblem('symphokart.com', ROOT)).toMatch(/domain you own/);
		expect(domainProblem('acme.symphokart.com', ROOT)).toMatch(/domain you own/);
		expect(domainProblem('acme.vercel.app', ROOT)).toMatch(/domain you own/);
		expect(domainProblem('acme.localhost', 'localhost')).toMatch(/domain you own/);
	});
});

describe('apex detection', () => {
	it('knows main domains from subdomains', () => {
		expect(isApex('mystore.com')).toBe(true);
		expect(isApex('mystore.co.in')).toBe(true);
		expect(isApex('www.mystore.com')).toBe(false);
		expect(isApex('shop.mystore.co.in')).toBe(false);
		expect(apexOf('shop.mystore.co.in')).toBe('mystore.co.in');
		expect(apexOf('a.b.mystore.com')).toBe('mystore.com');
	});

	it('offers www only for main domains', () => {
		expect(wwwAlias('mystore.com')).toBe('www.mystore.com');
		expect(wwwAlias('shop.mystore.com')).toBeNull();
	});
});

describe('requiredRecords', () => {
	it('uses an A record for a main domain', () => {
		const [txt, point] = requiredRecords('mystore.com', 'tok', T) as [DnsRecord, DnsRecord];
		expect(txt).toMatchObject({ type: 'TXT', name: '_symphokart', value: 'symphokart-verify=tok' });
		expect(point).toMatchObject({ type: 'A', name: '@', value: '76.76.21.21' });
	});

	it('uses a CNAME for a subdomain, named relative to the main domain', () => {
		const [txt, point] = requiredRecords('shop.mystore.co.in', 'tok', T) as [DnsRecord, DnsRecord];
		expect(txt.name).toBe('_symphokart.shop');
		expect(txt.fqdn).toBe('_symphokart.shop.mystore.co.in');
		expect(point).toMatchObject({ type: 'CNAME', name: 'shop', value: 'cname.vercel-dns.com' });
	});
});

describe('DNS answers', () => {
	it('matches our TXT value, joined across chunks', () => {
		expect(txtMatches([['v=spf1 -all'], ['symphokart-verify=', 'tok']], 'tok')).toBe(true);
		expect(txtMatches([['symphokart-verify=other']], 'tok')).toBe(false);
		expect(txtMatches([], 'tok')).toBe(false);
	});

	it('accepts our CNAME or our A record', () => {
		expect(pointsAtUs({ cname: ['CNAME.vercel-dns.com.'], a: [] }, T)).toBe(true);
		expect(pointsAtUs({ cname: [], a: ['1.2.3.4', '76.76.21.21'] }, T)).toBe(true);
		expect(pointsAtUs({ cname: ['shops.myshopify.com'], a: ['1.2.3.4'] }, T)).toBe(false);
	});
});
