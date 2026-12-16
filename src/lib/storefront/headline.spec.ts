import { describe, expect, it } from 'vitest';
import { fitLines, splitHeadline, textWidth, widthInLines } from './headline';

describe('textWidth', () => {
	it('knows wide letters from narrow ones', () => {
		expect(textWidth('MMMM', 'studio')).toBeGreaterThan(textWidth('IIII', 'studio') * 3);
	});
	it('measures capitals for the themes that set them', () => {
		expect(textWidth('mouly', 'studio')).toBe(textWidth('MOULY', 'studio'));
		expect(textWidth('mouly', 'lotus')).not.toBe(textWidth('MOULY', 'lotus'));
		expect(textWidth('mouly', 'mahal')).toBe(textWidth('MOULY', 'mahal'));
		expect(textWidth('mouly', 'volt')).not.toBe(textWidth('MOULY', 'volt'));
	});
	it('gives letters outside the fonts some width', () => {
		expect(textWidth('चाय', 'bazaar')).toBeGreaterThan(1);
	});
});

describe('widthInLines', () => {
	it('gets narrower with more lines, never below the longest word', () => {
		const text = 'Handmade toys and gifts';
		const one = widthInLines(text, 1, 'studio');
		const two = widthInLines(text, 2, 'studio');
		expect(two).toBeLessThan(one);
		expect(widthInLines(text, 9, 'studio')).toBeGreaterThanOrEqual(textWidth('Handmade', 'studio'));
	});
});

describe('fitLines', () => {
	it('keeps a short headline on one line', () => {
		expect(fitLines('Summa & co', 'studio', 8).lines).toBe(1);
	});
	it('breaks a long headline so the type stays large', () => {
		const fit = fitLines('Handmade toys and gifts for every little collector', 'studio', 8);
		expect(fit.lines).toBeGreaterThan(1);
	});
	it('never uses more lines than words, or than allowed', () => {
		expect(fitLines('Extraordinarily', 'studio', 1).lines).toBe(1);
		expect(fitLines('a b c d e f g h', 'studio', 0.1, 2).lines).toBeLessThan(3);
	});
});

describe('splitHeadline', () => {
	it('splits at the word nearest the middle', () => {
		expect(splitHeadline('Save up to 16%')).toEqual(['Save up', 'to 16%']);
	});
	it('never cuts a single word; the label completes it', () => {
		expect(splitHeadline('HotWheels', 'Collection')).toEqual(['HotWheels', 'collection']);
		expect(splitHeadline('mouly', 'Welcome to mouly')).toEqual(['Welcome to', 'mouly']);
		expect(splitHeadline('mouly', 'Welcome to our shop')).toEqual(['mouly', '']);
		expect(splitHeadline('mouly')).toEqual(['mouly', '']);
	});
});
