import { randomUUID } from 'node:crypto';
import type { Database } from 'better-sqlite3';
import {
	BUNDLE_ACTIVITIES,
	bundleRepsForSets,
	canLogBundle,
	isBundleSetCount,
	type BundleActivity
} from './bodyweight';

export type BundleWrite = {
	userId: string;
	sets: number;
	date: string;
	time: string;
	timestamp: string;
};

function optedInActivities(db: Database, userId: string, year: number): Array<{ activity: string }> {
	return db
		.prepare('SELECT activity FROM bodyweight_goals WHERE user_id = ? AND year = ?')
		.all(userId, year) as Array<{ activity: string }>;
}

export function userHasBundleCommitment(db: Database, userId: string, year: number): boolean {
	const row = db
		.prepare('SELECT user_id FROM bodyweight_bundle_commitments WHERE user_id = ? AND year = ?')
		.get(userId, year) as { user_id: string } | undefined;
	return Boolean(row);
}

export function userCanLogBundle(db: Database, userId: string, year: number): boolean {
	return userHasBundleCommitment(db, userId, year) && canLogBundle(optedInActivities(db, userId, year));
}

export function insertBundleEntries(db: Database, input: BundleWrite): string {
	if (!isBundleSetCount(input.sets)) {
		throw new Error('Please enter a valid number of sets (1-999)');
	}
	const year = Number(input.date.slice(0, 4));
	if (!userCanLogBundle(db, input.userId, year)) {
		throw new Error('Opt in to the 5/10/15 Bundle before logging bundle sets');
	}

	const bundleId = randomUUID();
	const reps = bundleRepsForSets(input.sets);
	const insert = db.prepare(
		`INSERT INTO bodyweight_entries
			(user_id, activity, reps, entry_date, entry_time, entry_timestamp, bundle_id, bundle_sets)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
	);

	const write = db.transaction(() => {
		for (const activity of BUNDLE_ACTIVITIES) {
			insert.run(
				input.userId,
				activity,
				reps[activity],
				input.date,
				input.time,
				input.timestamp,
				bundleId,
				input.sets
			);
		}
	});
	write();
	return bundleId;
}

export function updateBundleEntries(
	db: Database,
	userId: string,
	bundleId: string,
	input: Omit<BundleWrite, 'userId'>
): boolean {
	if (!isBundleSetCount(input.sets)) {
		throw new Error('Please enter a valid number of sets (1-999)');
	}
	const year = Number(input.date.slice(0, 4));
	if (!userCanLogBundle(db, userId, year)) {
		throw new Error('Opt in to the 5/10/15 Bundle before logging bundle sets');
	}

	const existing = db
		.prepare('SELECT id FROM bodyweight_entries WHERE user_id = ? AND bundle_id = ?')
		.all(userId, bundleId) as Array<{ id: number }>;
	if (existing.length === 0) return false;

	const reps = bundleRepsForSets(input.sets);
	const update = db.prepare(
		`UPDATE bodyweight_entries
		 SET reps = ?, entry_date = ?, entry_time = ?, entry_timestamp = ?, bundle_sets = ?
		 WHERE user_id = ? AND bundle_id = ? AND activity = ?`
	);
	const write = db.transaction(() => {
		for (const activity of BUNDLE_ACTIVITIES) {
			update.run(
				reps[activity],
				input.date,
				input.time,
				input.timestamp,
				input.sets,
				userId,
				bundleId,
				activity
			);
		}
	});
	write();
	return true;
}

export function unlinkBundle(db: Database, userId: string, bundleId: string): void {
	db.prepare(
		`UPDATE bodyweight_entries
		 SET bundle_id = NULL, bundle_sets = NULL
		 WHERE user_id = ? AND bundle_id = ?`
	).run(userId, bundleId);
}

export function deleteBodyweightEntry(
	db: Database,
	userId: string,
	entryId: number
): { found: boolean; unauthorized: boolean; deleted: number } {
	const entry = db
		.prepare('SELECT user_id, bundle_id FROM bodyweight_entries WHERE id = ?')
		.get(entryId) as { user_id: string; bundle_id: string | null } | undefined;

	if (!entry) return { found: false, unauthorized: false, deleted: 0 };
	if (entry.user_id !== userId) return { found: true, unauthorized: true, deleted: 0 };

	if (entry.bundle_id) {
		const result = db
			.prepare('DELETE FROM bodyweight_entries WHERE user_id = ? AND bundle_id = ?')
			.run(userId, entry.bundle_id);
		return { found: true, unauthorized: false, deleted: result.changes };
	}

	const result = db.prepare('DELETE FROM bodyweight_entries WHERE id = ? AND user_id = ?').run(entryId, userId);
	return { found: true, unauthorized: false, deleted: result.changes };
}

export function bundleTotals(
	db: Database,
	userId: string,
	year: number
): Record<BundleActivity, number> {
	const totals = { pullups: 0, pushups: 0, squats: 0 };
	const rows = db
		.prepare(
			`SELECT activity, SUM(reps) as reps FROM bodyweight_entries
			 WHERE user_id = ? AND strftime('%Y', entry_date) = ? AND activity IN ('pullups', 'pushups', 'squats')
			 GROUP BY activity`
		)
		.all(userId, String(year)) as Array<{ activity: BundleActivity; reps: number }>;
	for (const row of rows) {
		totals[row.activity] = row.reps;
	}
	return totals;
}
