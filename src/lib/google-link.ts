import { generateId } from 'lucia';
import db from './db';

const PENDING_TTL_MS = 10 * 60 * 1000;
export const GOOGLE_LINK_COOKIE = 'google_link_pending';

export type PendingGoogleLink = {
	id: string;
	user_id: string;
	google_id: string;
	email: string;
	expires_at: number;
};

export function createPendingGoogleLink(userId: string, googleId: string, email: string): string {
	db.prepare('DELETE FROM google_link_pending WHERE expires_at < ? OR user_id = ?').run(Date.now(), userId);
	const id = generateId(24);
	db.prepare(
		`INSERT INTO google_link_pending (id, user_id, google_id, email, expires_at)
		 VALUES (?, ?, ?, ?, ?)`
	).run(id, userId, googleId, email, Date.now() + PENDING_TTL_MS);
	return id;
}

export function getPendingGoogleLink(id: string | undefined): PendingGoogleLink | null {
	if (!id) return null;
	const row = db
		.prepare('SELECT id, user_id, google_id, email, expires_at FROM google_link_pending WHERE id = ?')
		.get(id) as PendingGoogleLink | undefined;
	if (!row) return null;
	if (row.expires_at < Date.now()) {
		db.prepare('DELETE FROM google_link_pending WHERE id = ?').run(id);
		return null;
	}
	return row;
}

export function deletePendingGoogleLink(id: string): void {
	db.prepare('DELETE FROM google_link_pending WHERE id = ?').run(id);
}
