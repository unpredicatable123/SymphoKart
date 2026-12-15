import { describe, expect, it } from 'vitest';
import { resolveHost, routePrefixFor, slugify, slugProblem } from './host';

const ROOT = 'symphokart.com';

describe('resolveHost', () => {
	it('maps the root domain to the marketing site', () => {
		expect(resolveHost('symphokart.com', ROOT)).toEqual({ kind: 'marketing' });
		expect(resolveHost('SymphoKart.com.', ROOT)).toEqual({ kind: 'marketing' });
	});

	it('maps admin. to Sympho Admin', () => {
		expect(resolveHost('admin.symphokart.com', ROOT)).toEqual({ kind: 'platform' });
	});

	it('maps a store subdomain to that store', () => {
		expect(resolveHost('acme.symphokart.com', ROOT)).toEqual({ kind: 'store', slug: 'acme' });
		expect(resolveHost('ACME.symphokart.com', ROOT)).toEqual({ kind: 'store', slug: 'acme' });
	});

	it('redirects www to the root domain', () => {
		expect(resolveHost('www.symphokart.com', ROOT)).toEqual({
			kind: 'redirect',
			to: 'symphokart.com'
		});
	});

	it('never treats a reserved name as a store', () => {
		for (const sub of ['api', 'app', 'mail', 'billing', 'symphokart']) {
			expect(resolveHost(`${sub}.symphokart.com`, ROOT)).toEqual({ kind: 'unknown' });
		}
	});

	it('rejects nested subdomains and look-alike hosts', () => {
		expect(resolveHost('a.acme.symphokart.com', ROOT).kind).toBe('unknown');
		expect(resolveHost('xn--80ak6aa92e.symphokart.com', ROOT).kind).toBe('unknown');
		// Foreign hosts are custom-domain candidates by their full name, never a store slug:
		// they are served only if a store has verified that exact name.
		expect(resolveHost('acme.symphokart.com.evil.io', ROOT)).toEqual({
			kind: 'custom',
			domain: 'acme.symphokart.com.evil.io'
		});
		expect(resolveHost('evilsymphokart.com', ROOT)).toEqual({
			kind: 'custom',
			domain: 'evilsymphokart.com'
		});
	});

	it('treats public domain names as custom domains', () => {
		expect(resolveHost('WWW.MyStore.co.in.', ROOT)).toEqual({
			kind: 'custom',
			domain: 'www.mystore.co.in'
		});
		expect(routePrefixFor({ kind: 'custom', domain: 'mystore.com' })).toBe('/store');
	});

	it('never treats IPs, localhost or Vercel hosts as custom domains', () => {
		for (const h of [
			'127.0.0.1',
			'[::1]:5173',
			'localhost',
			'foo.localhost',
			'app.vercel.app',
			'intranet'
		]) {
			expect(resolveHost(h, ROOT).kind, h).toBe('unknown');
		}
	});

	it('works with *.localhost and a port in development', () => {
		expect(resolveHost('localhost:5173', 'localhost')).toEqual({ kind: 'marketing' });
		expect(resolveHost('admin.localhost:5173', 'localhost')).toEqual({ kind: 'platform' });
		expect(resolveHost('acme.localhost:5173', 'localhost')).toEqual({
			kind: 'store',
			slug: 'acme'
		});
	});

	it('gives every target its own route folder', () => {
		expect(routePrefixFor({ kind: 'platform' })).toBe('/platform');
		expect(routePrefixFor({ kind: 'store', slug: 'acme' })).toBe('/store');
		expect(routePrefixFor({ kind: 'marketing' })).toBe('/site');
		expect(routePrefixFor({ kind: 'unknown' })).toBe('/unknown');
	});
});

describe('store names', () => {
	it('accepts good names', () => {
		expect(slugProblem('acme')).toBeNull();
		expect(slugProblem('priyas-kitchen')).toBeNull();
		expect(slugProblem('store24x7')).toBeNull();
	});

	it('explains bad names', () => {
		expect(slugProblem('ab')).toMatch(/at least/);
		expect(slugProblem('-acme')).toMatch(/lowercase/);
		expect(slugProblem('Acme')).toMatch(/lowercase/);
		expect(slugProblem('a--b')).toMatch(/next to each other/);
		expect(slugProblem('admin')).toMatch(/reserved/);
		expect(slugProblem('a'.repeat(31))).toMatch(/at most/);
	});

	it('slugifies display names', () => {
		expect(slugify("Priya's Kitchen & Co.")).toBe('priyas-kitchen-co');
		expect(slugify('  Café Délice  ')).toBe('cafe-delice');
		expect(slugify('x'.repeat(40))).toHaveLength(30);
	});
});
