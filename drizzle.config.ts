import { existsSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';

if (existsSync('.env')) process.loadEnvFile('.env');

// `db:generate` only diffs the schema and needs no database; `db:migrate` does.
export default defineConfig({
	// Platform and identity tables, then store-owned tables (merchant admin).
	schema: ['./src/lib/server/db/schema.ts', './src/lib/server/db/schema-store.ts'],
	out: './drizzle',
	dialect: 'postgresql',
	dbCredentials: { url: process.env.DATABASE_URL ?? '' },
	strict: true,
	verbose: true
});
