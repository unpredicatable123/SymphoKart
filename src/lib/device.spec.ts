import { describe, expect, it } from 'vitest';
import { deviceIcon, deviceLabel } from './device';

const CHROME_WIN =
	'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const EDGE_WIN = CHROME_WIN + ' Edg/131.0.0.0';
const SAFARI_IPHONE =
	'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const FIREFOX_MAC =
	'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.5; rv:132.0) Gecko/20100101 Firefox/132.0';

describe('deviceLabel', () => {
	it('names browser and OS', () => {
		expect(deviceLabel(CHROME_WIN)).toBe('Chrome on Windows');
		expect(deviceLabel(EDGE_WIN)).toBe('Edge on Windows');
		expect(deviceLabel(SAFARI_IPHONE)).toBe('Safari on iPhone');
		expect(deviceLabel(FIREFOX_MAC)).toBe('Firefox on Mac');
	});
	it('handles missing or odd agents', () => {
		expect(deviceLabel(null)).toBe('Unknown device');
		expect(deviceLabel('curl/8.0')).toBe('Unknown device');
	});
	it('picks an icon', () => {
		expect(deviceIcon(SAFARI_IPHONE)).toBe('smartphone');
		expect(deviceIcon(CHROME_WIN)).toBe('computer');
	});
});
