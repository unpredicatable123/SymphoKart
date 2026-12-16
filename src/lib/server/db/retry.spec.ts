import { describe, expect, it, vi } from 'vitest';
import { neverSent, retryingFetch } from './retry';

const failed = (cause: object) => Object.assign(new TypeError('fetch failed'), { cause });
const timeout = failed({ code: 'UND_ERR_CONNECT_TIMEOUT' });

describe('neverSent', () => {
	it('is true when no connection was made', () => {
		expect(neverSent(timeout)).toBe(true);
		expect(neverSent(failed({ code: 'ENOTFOUND', syscall: 'getaddrinfo' }))).toBe(true);
		const tried = { code: 'ETIMEDOUT', syscall: 'connect' };
		expect(neverSent(failed({ code: 'ETIMEDOUT', errors: [tried, tried] }))).toBe(true);
	});

	it('is false once the request may have reached the database', () => {
		expect(neverSent(failed({ code: 'ECONNRESET', syscall: 'read' }))).toBe(false);
		expect(neverSent(failed({ code: 'ETIMEDOUT', syscall: 'read' }))).toBe(false);
		expect(neverSent(failed({ code: 'UND_ERR_HEADERS_TIMEOUT' }))).toBe(false);
		expect(neverSent(new Error('other'))).toBe(false);
		expect(neverSent(undefined)).toBe(false);
	});
});

describe('retryingFetch', () => {
	it('tries again until it connects', async () => {
		const ok = new Response('ok');
		const send = vi.fn().mockRejectedValueOnce(timeout).mockResolvedValueOnce(ok);
		await expect(retryingFetch(send, [0, 0])('http://db')).resolves.toBe(ok);
		expect(send).toHaveBeenCalledTimes(2);
	});

	it('gives up after the last wait', async () => {
		const send = vi.fn().mockRejectedValue(timeout);
		await expect(retryingFetch(send, [0, 0])('http://db')).rejects.toBe(timeout);
		expect(send).toHaveBeenCalledTimes(3);
	});

	it('never repeats a request that may have been handled', async () => {
		const reset = failed({ code: 'ECONNRESET', syscall: 'read' });
		const send = vi.fn().mockRejectedValue(reset);
		await expect(retryingFetch(send, [0, 0])('http://db')).rejects.toBe(reset);
		expect(send).toHaveBeenCalledTimes(1);
	});
});
