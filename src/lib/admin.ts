import { env } from '$env/dynamic/private';
import db from './db';
import { normalizeEmail } from './email';

export function parseAdminEmails(raw: string | undefined): string[] {
	if (!raw) return [];
	return raw
		.split(',')
		.map((value) => normalizeEmail(value))
		.filter((value): value is string => Boolean(value));
}

export function grantAdminIfListed(email: string): void {
	const emails = parseAdminEmails(env.ADMIN_EMAILS);
	if (!emails.includes(email)) return;
	db.prepare('UPDATE users SET is_admin = 1 WHERE email = ? COLLATE NOCASE').run(email);
}

export function bootstrapAdmins(): void {
	const emails = parseAdminEmails(env.ADMIN_EMAILS);
	if (emails.length > 0) {
		const grant = db.prepare('UPDATE users SET is_admin = 1 WHERE email = ? COLLATE NOCASE');
		for (const email of emails) {
			grant.run(email);
		}
	}

	const adminCount = (
		db.prepare('SELECT COUNT(*) as count FROM users WHERE is_admin = 1').get() as { count: number }
	).count;
	if (adminCount === 0 && emails.length === 0) {
		const earliest = db
			.prepare('SELECT id FROM users ORDER BY created_at ASC, id ASC LIMIT 1')
			.get() as { id: string } | undefined;
		if (earliest) {
			db.prepare('UPDATE users SET is_admin = 1 WHERE id = ?').run(earliest.id);
		}
	}
}

export function isAdminUser(userId: string): boolean {
	const row = db.prepare('SELECT is_admin FROM users WHERE id = ?').get(userId) as
		| { is_admin: number }
		| undefined;
	return Boolean(row?.is_admin);
}
