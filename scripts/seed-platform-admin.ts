/**
 * Create (or reset the password of) a Sympho Admin account.
 *
 *   npm run platform:seed -- you@symphozen.com "Your Name"
 *
 * Email and name can also come from SEED_ADMIN_EMAIL / SEED_ADMIN_NAME in .env.
 * The password is always typed at a hidden prompt, never passed as an
 * argument or stored in a file.
 */
import { createInterface } from 'node:readline';
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { sql } from 'drizzle-orm';
import { hash } from '@node-rs/argon2';
import {
	auditLog,
	platformBackupCodes,
	platformSessions,
	platformUsers
} from '../src/lib/server/db/schema';

const OPTIONS = { memoryCost: 19456, timeCost: 2, outputLen: 32, parallelism: 1 } as const;

function promptHidden(question: string): Promise<string> {
	return new Promise((resolve) => {
		const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
		let muted = false;
		// Echo nothing while the password is typed.
		(rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => {
			if (!muted) process.stdout.write(s);
		};
		rl.question(question, (answer) => {
			rl.close();
			process.stdout.write('\n');
			resolve(answer);
		});
		muted = true;
	});
}

async function main() {
	const url = process.env.DATABASE_URL;
	if (!url) throw new Error('DATABASE_URL is not set (add it to .env)');

	const email = (process.argv[2] ?? process.env.SEED_ADMIN_EMAIL ?? '').trim().toLowerCase();
	const name = (process.argv[3] ?? process.env.SEED_ADMIN_NAME ?? '').trim();
	if (!email || !name) {
		throw new Error('Usage: npm run platform:seed -- <email> "<full name>"');
	}

	const password = await promptHidden(`Password for ${email} (min 10 characters): `);
	if (password.length < 10) throw new Error('Password must be at least 10 characters.');
	const again = await promptHidden('Repeat password: ');
	if (password !== again) throw new Error('Passwords do not match.');

	const db = drizzle(neon(url));
	const passwordHash = await hash(password, OPTIONS);

	const [existing] = await db
		.select({ id: platformUsers.id })
		.from(platformUsers)
		.where(sql`lower(${platformUsers.email}) = ${email}`)
		.limit(1);

	if (existing) {
		// The recovery path for a lost phone and lost backup codes: a new
		// password, two-step login off, and every session signed out.
		await db.batch([
			db
				.update(platformUsers)
				.set({
					name,
					passwordHash,
					disabledAt: null,
					totpSecret: null,
					totpEnabledAt: null,
					totpLastStep: null
				})
				.where(sql`${platformUsers.id} = ${existing.id}`),
			db.delete(platformBackupCodes).where(sql`${platformBackupCodes.userId} = ${existing.id}`),
			db.delete(platformSessions).where(sql`${platformSessions.userId} = ${existing.id}`),
			db.insert(auditLog).values({
				actorType: 'system',
				actorId: existing.id,
				action: 'platform.two_step_reset'
			})
		]);
		console.log(
			`Updated Sympho Admin account ${email}: new password, two-step login off, all sessions signed out.`
		);
	} else {
		await db.insert(platformUsers).values({ email, name, passwordHash, role: 'owner' });
		console.log(`Created Sympho Admin account ${email} (owner).`);
	}
}

main().catch((err) => {
	console.error((err as Error).message);
	process.exit(1);
});
