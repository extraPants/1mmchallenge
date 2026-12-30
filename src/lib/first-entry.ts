import type { Database } from 'better-sqlite3';

export function meterEntryCountForYear(db: Database, userId: string, year: number): number {
	const row = db
		.prepare(
			"SELECT COUNT(*) as count FROM progress_entries WHERE user_id = ? AND strftime('%Y', entry_date) = ?"
		)
		.get(userId, String(year)) as { count: number };
	return row.count;
}

export function isFirstMeterEntryOfYear(db: Database, userId: string, year: number): boolean {
	return meterEntryCountForYear(db, userId, year) === 0;
}
