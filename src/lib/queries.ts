import db from './db';
import {
	BODYWEIGHT_ACTIVITIES,
	type BodyweightActivity,
	type BodyweightTier
} from './bodyweight';
import type { AmountEntry } from './pacing';

export type BodyweightGoal = {
	activity: BodyweightActivity;
	tier: BodyweightTier;
	annual_target: number;
};

export type BodyweightEntry = {
	id: number;
	user_id: string;
	activity: BodyweightActivity;
	reps: number;
	entry_date: string;
	entry_time: string | null;
	entry_timestamp: string | null;
	created_at: string;
	bundle_id: string | null;
	bundle_sets: number | null;
};

export function getMeterEntriesForYear(userId: string, year: number): Array<{ entry_date: string; meters: number }> {
	return db
		.prepare(
			`SELECT entry_date, meters FROM progress_entries
			 WHERE user_id = ? AND strftime('%Y', entry_date) = ?
			 ORDER BY entry_date ASC, entry_timestamp ASC, id ASC`
		)
		.all(userId, String(year)) as Array<{ entry_date: string; meters: number }>;
}

export function getMeterEntriesForUsersYear(
	userIds: string[],
	year: number
): Map<string, Array<{ entry_date: string; meters: number }>> {
	const map = new Map<string, Array<{ entry_date: string; meters: number }>>();
	if (userIds.length === 0) return map;
	const placeholders = userIds.map(() => '?').join(',');
	const rows = db
		.prepare(
			`SELECT user_id, entry_date, meters FROM progress_entries
			 WHERE strftime('%Y', entry_date) = ? AND user_id IN (${placeholders})
			 ORDER BY entry_date ASC, entry_timestamp ASC, id ASC`
		)
		.all(String(year), ...userIds) as Array<{ user_id: string; entry_date: string; meters: number }>;
	for (const row of rows) {
		const list = map.get(row.user_id) ?? [];
		list.push({ entry_date: row.entry_date, meters: row.meters });
		map.set(row.user_id, list);
	}
	return map;
}

export function getBodyweightGoals(userId: string, year: number): BodyweightGoal[] {
	return db
		.prepare(
			`SELECT activity, tier, annual_target FROM bodyweight_goals
			 WHERE user_id = ? AND year = ?`
		)
		.all(userId, year) as BodyweightGoal[];
}

export function getBodyweightGoalsForUsers(
	userIds: string[],
	year: number
): Map<string, BodyweightGoal[]> {
	const map = new Map<string, BodyweightGoal[]>();
	if (userIds.length === 0) return map;
	const placeholders = userIds.map(() => '?').join(',');
	const rows = db
		.prepare(
			`SELECT user_id, activity, tier, annual_target FROM bodyweight_goals
			 WHERE year = ? AND user_id IN (${placeholders})`
		)
		.all(year, ...userIds) as Array<BodyweightGoal & { user_id: string }>;
	for (const row of rows) {
		const list = map.get(row.user_id) ?? [];
		list.push({ activity: row.activity, tier: row.tier, annual_target: row.annual_target });
		map.set(row.user_id, list);
	}
	return map;
}

export function getBodyweightEntries(
	userId: string,
	options?: { year?: number; activity?: BodyweightActivity; limit?: number }
): BodyweightEntry[] {
	const clauses = ['user_id = ?'];
	const params: Array<string | number> = [userId];
	if (options?.year) {
		clauses.push("strftime('%Y', entry_date) = ?");
		params.push(String(options.year));
	}
	if (options?.activity) {
		clauses.push('activity = ?');
		params.push(options.activity);
	}
	const limitSql = options?.limit ? ' LIMIT ?' : '';
	if (options?.limit) params.push(options.limit);
	return db
		.prepare(
			`SELECT * FROM bodyweight_entries
			 WHERE ${clauses.join(' AND ')}
			 ORDER BY entry_timestamp DESC, created_at DESC, id DESC${limitSql}`
		)
		.all(...params) as BodyweightEntry[];
}

export function getBodyweightAmountEntries(
	userId: string,
	year: number,
	activity: BodyweightActivity
): AmountEntry[] {
	const rows = db
		.prepare(
			`SELECT entry_date, reps FROM bodyweight_entries
			 WHERE user_id = ? AND activity = ? AND strftime('%Y', entry_date) = ?
			 ORDER BY entry_date ASC, entry_timestamp ASC, id ASC`
		)
		.all(userId, activity, String(year)) as Array<{ entry_date: string; reps: number }>;
	return rows.map((row) => ({ entry_date: row.entry_date, amount: row.reps }));
}

export function getAggregateBodyweightEntriesForUsers(
	userIds: string[],
	year: number
): Map<string, AmountEntry[]> {
	const map = new Map<string, AmountEntry[]>();
	if (userIds.length === 0) return map;
	const placeholders = userIds.map(() => '?').join(',');
	const rows = db
		.prepare(
			`SELECT user_id, entry_date, SUM(reps) as reps FROM bodyweight_entries
			 WHERE strftime('%Y', entry_date) = ? AND user_id IN (${placeholders})
			 GROUP BY user_id, entry_date
			 ORDER BY entry_date ASC`
		)
		.all(String(year), ...userIds) as Array<{ user_id: string; entry_date: string; reps: number }>;
	for (const row of rows) {
		const list = map.get(row.user_id) ?? [];
		list.push({ entry_date: row.entry_date, amount: row.reps });
		map.set(row.user_id, list);
	}
	return map;
}

export function getBodyweightAmountEntriesForUsers(
	userIds: string[],
	year: number,
	activity: BodyweightActivity
): Map<string, AmountEntry[]> {
	const map = new Map<string, AmountEntry[]>();
	if (userIds.length === 0) return map;
	const placeholders = userIds.map(() => '?').join(',');
	const rows = db
		.prepare(
			`SELECT user_id, entry_date, reps FROM bodyweight_entries
			 WHERE activity = ? AND strftime('%Y', entry_date) = ? AND user_id IN (${placeholders})
			 ORDER BY entry_date ASC, entry_timestamp ASC, id ASC`
		)
		.all(activity, String(year), ...userIds) as Array<{
		user_id: string;
		entry_date: string;
		reps: number;
	}>;
	for (const row of rows) {
		const list = map.get(row.user_id) ?? [];
		list.push({ entry_date: row.entry_date, amount: row.reps });
		map.set(row.user_id, list);
	}
	return map;
}

export function availableYearsForUser(userId: string): number[] {
	const meterYears = db
		.prepare(
			"SELECT DISTINCT strftime('%Y', entry_date) as year FROM progress_entries WHERE user_id = ?"
		)
		.all(userId) as Array<{ year: string }>;
	const bodyYears = db
		.prepare(
			"SELECT DISTINCT strftime('%Y', entry_date) as year FROM bodyweight_entries WHERE user_id = ?"
		)
		.all(userId) as Array<{ year: string }>;
	const goalYears = db
		.prepare('SELECT DISTINCT year FROM bodyweight_goals WHERE user_id = ?')
		.all(userId) as Array<{ year: number }>;
	const years = new Set<number>();
	for (const row of meterYears) years.add(parseInt(row.year, 10));
	for (const row of bodyYears) years.add(parseInt(row.year, 10));
	for (const row of goalYears) years.add(row.year);
	return [...years].sort((a, b) => b - a);
}

export type BundleCommitment = {
	pullups_target: number;
	pushups_target: number;
	squats_target: number;
};

export function getBundleCommitment(userId: string, year: number): BundleCommitment | null {
	const row = db
		.prepare(
			`SELECT pullups_target, pushups_target, squats_target
			 FROM bodyweight_bundle_commitments
			 WHERE user_id = ? AND year = ?`
		)
		.get(userId, year) as BundleCommitment | undefined;
	return row ?? null;
}

export function isOptedIn(userId: string, year: number, activity: BodyweightActivity): boolean {
	const row = db
		.prepare('SELECT id FROM bodyweight_goals WHERE user_id = ? AND year = ? AND activity = ?')
		.get(userId, year, activity) as { id: number } | undefined;
	return Boolean(row);
}

export { BODYWEIGHT_ACTIVITIES };
