type ProductOption = { name: string; values: string[] };

/** "Size: M · Colour: Red", or "" for a product without options. */
export function variantLabel(options: ProductOption[], values: string[]): string {
	return options
		.map((o, i) => (values[i] ? `${o.name}: ${values[i]}` : ''))
		.filter(Boolean)
		.join(' · ');
}
