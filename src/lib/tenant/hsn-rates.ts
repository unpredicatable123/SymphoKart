/**
 * The GST rate for an HSN code, so the product form fills the rate in from
 * the code, and a short list of everyday items with their HSN codes to
 * suggest one from the product's category and name. The store's own products
 * with the same code come first; a code not listed here asks for the rate.
 *
 * Rates as revised from 22 September 2025 (5% and 18%, 40% for demerit
 * goods). Only headings with one clear rate are listed; where a rate depends
 * on the item, it is left out or the note says so. Check against CBIC's rate
 * notifications when the Council changes rates.
 */

type Suggestion = {
	rateBp: number;
	note?: string;
	/** Clothing and footwear: this rate above ₹2,500 a piece (before GST). */
	above2500?: number;
};

const UP_TO_2500 = 'Pieces selling above ₹2,500 are 18%.';
/** ₹2,500 a piece, before GST. */
export const PIECE_LIMIT_PAISE = 250000;

/** Longest matching prefix wins: a chapter (2 digits), a heading (4) or more. */
const TABLE: Record<string, Suggestion> = {
	// Food
	'0401': { rateBp: 0 },
	'0402': { rateBp: 500 },
	'0405': { rateBp: 500 },
	'0409': { rateBp: 500 },
	'0801': { rateBp: 500 },
	'0802': { rateBp: 500 },
	'0901': { rateBp: 500 },
	'0902': { rateBp: 500 },
	'0904': { rateBp: 500 },
	'0906': { rateBp: 500 },
	'0908': { rateBp: 500 },
	'0909': { rateBp: 500 },
	'0910': { rateBp: 500 },
	'1701': { rateBp: 500 },
	'1704': { rateBp: 500 },
	'1806': { rateBp: 500 },
	'1901': { rateBp: 500 },
	'1902': { rateBp: 500 },
	'1904': { rateBp: 500 },
	'1905': { rateBp: 500, note: 'Plain bread, roti and khakhra are 0%.' },
	'2007': { rateBp: 500 },
	'2008': { rateBp: 500 },
	'2009': { rateBp: 500 },
	'2101': { rateBp: 500 },
	'2103': { rateBp: 500 },
	'2104': { rateBp: 500 },
	'2105': { rateBp: 500 },
	'2106': { rateBp: 500 },
	// Personal care, home
	'3004': { rateBp: 500, note: 'Some life-saving medicines are 0%.' },
	'3208': { rateBp: 1800 },
	'3209': { rateBp: 1800 },
	'3210': { rateBp: 1800 },
	'3303': { rateBp: 1800 },
	'3305': { rateBp: 500 },
	'3306': { rateBp: 500 },
	'330741': { rateBp: 500 },
	'3401': { rateBp: 500 },
	'3402': { rateBp: 1800 },
	'2523': { rateBp: 1800 },
	// Paper and books
	'4901': { rateBp: 0 },
	'482020': { rateBp: 0 },
	// Textiles, clothing, footwear
	'50': { rateBp: 500 },
	'51': { rateBp: 500 },
	'52': { rateBp: 500 },
	'53': { rateBp: 500 },
	'54': { rateBp: 500 },
	'55': { rateBp: 500 },
	'61': { rateBp: 500, note: UP_TO_2500, above2500: 1800 },
	'62': { rateBp: 500, note: UP_TO_2500, above2500: 1800 },
	'63': { rateBp: 500, note: UP_TO_2500, above2500: 1800 },
	'64': { rateBp: 500, note: UP_TO_2500, above2500: 1800 },
	// Kitchen, jewellery
	'6911': { rateBp: 500 },
	'6912': { rateBp: 500 },
	'7323': { rateBp: 500 },
	'7106': { rateBp: 300 },
	'7108': { rateBp: 300 },
	'7113': { rateBp: 300 },
	'7117': { rateBp: 300 },
	// Electronics and appliances
	'8415': { rateBp: 1800 },
	'8418': { rateBp: 1800 },
	'8450': { rateBp: 1800 },
	'8471': { rateBp: 1800 },
	'8509': { rateBp: 1800 },
	'8516': { rateBp: 1800 },
	'8517': { rateBp: 1800 },
	'8528': { rateBp: 1800 },
	// Others
	'8712': { rateBp: 500 },
	'9004': { rateBp: 500 },
	'9101': { rateBp: 1800 },
	'9102': { rateBp: 1800 },
	'9403': { rateBp: 1800 },
	'9404': { rateBp: 1800 },
	'9503': { rateBp: 500 },
	'9506': { rateBp: 500 },
	'9609': { rateBp: 0 },
	'9619': { rateBp: 0 }
};

/**
 * The usual rate for an HSN code, or null when it is not clear from the code.
 * `piecePaise`, the dearest piece before GST, picks the rate for clothing and
 * footwear above ₹2,500.
 */
export function suggestGstRate(code: string, piecePaise = 0): Suggestion | null {
	if (!/^\d{4,8}$/.test(code) || /^99/.test(code)) return null;
	for (let n = Math.min(code.length, 8); n >= 2; n--) {
		const hit = TABLE[code.slice(0, n)];
		if (!hit) continue;
		if (hit.above2500 !== undefined && piecePaise > PIECE_LIMIT_PAISE)
			return { rateBp: hit.above2500, note: 'Above ₹2,500 a piece.' };
		return hit;
	}
	return null;
}

// ---------------------------------------------------------------------------
// Everyday items and their HSN codes, suggested from the category and name
// ---------------------------------------------------------------------------

export type HsnItem = { code: string; item: string };

/** Each code here has a rate in TABLE, so choosing one fills the rate too. */
const ITEMS: (HsnItem & { words: string[] })[] = [
	{
		code: '6109',
		item: 'T-shirts and vests',
		words: [
			't-shirt',
			'tshirt',
			'tee',
			'vest',
			'top',
			'clothing',
			'apparel',
			'garment',
			'fashion',
			'wear'
		]
	},
	{
		code: '6205',
		item: 'Men’s shirts',
		words: ['shirt', 'men', 'clothing', 'apparel', 'garment', 'fashion', 'wear']
	},
	{
		code: '6203',
		item: 'Men’s trousers, jeans and suits',
		words: [
			'trouser',
			'pant',
			'jean',
			'men',
			'suit',
			'clothing',
			'apparel',
			'garment',
			'fashion',
			'wear'
		]
	},
	{
		code: '6204',
		item: 'Women’s kurtis, dresses and skirts',
		words: [
			'kurti',
			'kurta',
			'dress',
			'women',
			'ladies',
			'skirt',
			'salwar',
			'lehenga',
			'ethnic',
			'clothing',
			'apparel',
			'garment',
			'fashion',
			'wear'
		]
	},
	{ code: '5007', item: 'Silk sarees and silk fabric', words: ['saree', 'sari', 'silk'] },
	{
		code: '5208',
		item: 'Cotton sarees and cotton fabric',
		words: ['saree', 'sari', 'cotton', 'fabric', 'cloth']
	},
	{
		code: '6302',
		item: 'Bedsheets, towels and table linen',
		words: ['bedsheet', 'bed sheet', 'towel', 'linen', 'home textile', 'home', 'bedding']
	},
	{
		code: '6403',
		item: 'Leather footwear',
		words: ['shoe', 'footwear', 'sandal', 'chappal', 'leather']
	},
	{
		code: '6404',
		item: 'Sports shoes and canvas footwear',
		words: ['sneaker', 'canvas', 'sports shoe', 'shoe', 'footwear']
	},
	{
		code: '7113',
		item: 'Gold and silver jewellery',
		words: ['jewellery', 'jewelry', 'gold', 'silver', 'ring', 'necklace', 'earring', 'bangle']
	},
	{
		code: '7117',
		item: 'Imitation jewellery',
		words: [
			'imitation',
			'artificial',
			'fashion jewellery',
			'jewellery',
			'jewelry',
			'bangle',
			'accessor'
		]
	},
	{ code: '0902', item: 'Tea', words: ['tea', 'chai', 'grocery', 'beverage'] },
	{ code: '0901', item: 'Coffee beans and powder', words: ['coffee', 'grocery', 'beverage'] },
	{
		code: '0910',
		item: 'Turmeric, ginger and mixed spices',
		words: ['spice', 'masala', 'turmeric', 'ginger', 'haldi', 'grocery', 'masala']
	},
	{
		code: '0904',
		item: 'Pepper and chilli',
		words: ['pepper', 'chilli', 'chili', 'spice', 'masala', 'grocery']
	},
	{ code: '0908', item: 'Cardamom and nutmeg', words: ['cardamom', 'elaichi', 'nutmeg', 'spice'] },
	{
		code: '0909',
		item: 'Cumin, coriander and fennel seeds',
		words: ['cumin', 'jeera', 'coriander', 'fennel', 'saunf', 'spice', 'grocery']
	},
	{ code: '0409', item: 'Honey', words: ['honey'] },
	{ code: '0801', item: 'Cashew nuts', words: ['cashew', 'kaju', 'dry fruit', 'nut'] },
	{
		code: '0802',
		item: 'Almonds, walnuts and pistachios',
		words: ['almond', 'badam', 'walnut', 'pista', 'dry fruit', 'nut']
	},
	{ code: '0405', item: 'Ghee and butter', words: ['ghee', 'butter', 'dairy'] },
	{
		code: '2106',
		item: 'Namkeen, mithai and ready snacks',
		words: ['namkeen', 'snack', 'mithai', 'sweet', 'food', 'grocery']
	},
	{ code: '1704', item: 'Candies and toffees', words: ['candy', 'toffee', 'sweet', 'confection'] },
	{ code: '1806', item: 'Chocolates', words: ['chocolate', 'cocoa'] },
	{
		code: '1905',
		item: 'Biscuits, cakes and cookies',
		words: ['biscuit', 'cookie', 'cake', 'bakery', 'rusk', 'grocery', 'snack']
	},
	{
		code: '1902',
		item: 'Pasta, noodles and vermicelli',
		words: ['pasta', 'noodle', 'vermicelli', 'semiya']
	},
	{ code: '2007', item: 'Jams and fruit spreads', words: ['jam', 'spread'] },
	{ code: '2009', item: 'Fruit juices', words: ['juice'] },
	{
		code: '3401',
		item: 'Soaps',
		words: ['soap', 'bath', 'personal care', 'beauty', 'cosmetic', 'skin']
	},
	{
		code: '3305',
		item: 'Shampoo and hair oil',
		words: ['shampoo', 'hair', 'personal care', 'beauty', 'cosmetic']
	},
	{ code: '3306', item: 'Toothpaste and tooth powder', words: ['toothpaste', 'tooth', 'oral'] },
	{
		code: '3303',
		item: 'Perfumes and attar',
		words: ['perfume', 'attar', 'fragrance', 'deo', 'beauty', 'cosmetic']
	},
	{
		code: '33074100',
		item: 'Agarbatti and incense',
		words: ['agarbatti', 'incense', 'dhoop', 'pooja', 'puja']
	},
	{
		code: '3402',
		item: 'Detergents and cleaners',
		words: ['detergent', 'cleaner', 'washing', 'cleaning']
	},
	{ code: '4901', item: 'Printed books', words: ['book'] },
	{
		code: '48202000',
		item: 'Notebooks and exercise books',
		words: ['notebook', 'stationery', 'exercise book']
	},
	{ code: '9503', item: 'Toys', words: ['toy', 'kids', 'game'] },
	{
		code: '9506',
		item: 'Sports and fitness goods',
		words: ['sport', 'fitness', 'gym', 'cricket', 'yoga']
	},
	{
		code: '8517',
		item: 'Mobile phones',
		words: ['mobile', 'phone', 'smartphone', 'electronic', 'gadget']
	},
	{
		code: '8471',
		item: 'Laptops and computers',
		words: ['laptop', 'computer', 'pc', 'electronic', 'gadget']
	},
	{ code: '8528', item: 'TVs and monitors', words: ['tv', 'television', 'monitor', 'electronic'] },
	{
		code: '8509',
		item: 'Mixers and grinders',
		words: ['mixer', 'grinder', 'blender', 'appliance', 'electronic', 'home appliance']
	},
	{
		code: '8516',
		item: 'Irons, kettles and heaters',
		words: ['iron', 'kettle', 'heater', 'induction', 'appliance', 'electronic', 'home appliance']
	},
	{
		code: '7323',
		item: 'Steel utensils and cookware',
		words: ['utensil', 'kitchen', 'cookware', 'steel', 'vessel']
	},
	{
		code: '6912',
		item: 'Ceramic plates, mugs and crockery',
		words: ['ceramic', 'mug', 'crockery', 'plate', 'kitchen']
	},
	{
		code: '9403',
		item: 'Furniture',
		words: ['furniture', 'table', 'chair', 'sofa', 'shelf', 'home', 'decor']
	},
	{
		code: '9404',
		item: 'Mattresses, pillows and cushions',
		words: ['mattress', 'pillow', 'cushion', 'bedding', 'home']
	},
	{
		code: '9004',
		item: 'Spectacles and sunglasses',
		words: ['spectacle', 'sunglass', 'eyewear', 'glasses', 'accessor']
	},
	{ code: '9102', item: 'Watches', words: ['watch', 'accessor'] },
	{ code: '8712', item: 'Bicycles', words: ['bicycle', 'cycle'] },
	{ code: '9619', item: 'Sanitary pads', words: ['sanitary', 'napkin', 'pad'] }
];

/** The item an HSN code stands for in the list, if it is listed. */
export const hsnItemName = (code: string): string | null =>
	ITEMS.find((i) => i.code === code)?.item ?? null;

/**
 * HSN codes for the items that best match the category and product name,
 * most matching words first.
 */
export function hsnItemsFor(text: string, limit = 5): HsnItem[] {
	const t = ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
	const has = (w: string) => t.includes(` ${w.replace(/[^a-z0-9]+/g, ' ').trim()}`);
	return ITEMS.map((i) => ({ i, score: i.words.filter(has).length }))
		.filter((x) => x.score > 0)
		.sort((a, b) => b.score - a.score)
		.slice(0, limit)
		.map(({ i }) => ({ code: i.code, item: i.item }));
}
