import Database from 'better-sqlite3';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
	canLogBundle,
	formatBundleBreakdown,
	formatBundleCommitmentPreview,
	formatBundleRecentLabel,
	groupBodyweightEntriesForRecent
} from '../src/lib/bodyweight.ts';
import {
	bundleTotals,
	deleteBodyweightEntry,
	insertBundleEntries,
	updateBundleEntries,
	userCanLogBundle
} from '../src/lib/bundle-store.ts';
import { applyChallengeMigrations } from '../src/lib/migrate.ts';
import { computePacing } from '../src/lib/pacing.ts';

function assert(condition: unknown, message: string): void {
	if (!condition) throw new Error(message);
}

function assertEqual(actual: unknown, expected: unknown, label: string): void {
	if (actual !== expected) {
		throw new Error(`${label}: expected ${expected}, got ${actual}`);
	}
}

assert(!canLogBundle([{ activity: 'pullups' }, { activity: 'pushups' }]), 'two activities cannot log a bundle');
assert(
	canLogBundle([{ activity: 'pullups' }, { activity: 'pushups' }, { activity: 'squats' }]),
	'all three activities can support a bundle commitment'
);
assertEqual(
	formatBundleCommitmentPreview(2027),
	'12,000 pull-ups · 24,000 push-ups · 36,000 body squats (2,400 sets/yr, ~6.6 sets/day)',
	'recommended 2027 bundle commitment preview'
);
assertEqual(
	formatBundleBreakdown(1),
	'1 set = 5 pull-ups · 10 push-ups · 15 body squats',
	'one-set breakdown'
);
assertEqual(
	formatBundleBreakdown(3),
	'3 sets = 15 pull-ups · 30 push-ups · 45 body squats',
	'three-set breakdown'
);
assertEqual(
	formatBundleRecentLabel(1),
	'1 × 5/10/15 set · 5 pull-ups, 10 push-ups, 15 squats',
	'recent bundle label'
);

const grouped = groupBodyweightEntriesForRecent(
	[
		{ id: 3, activity: 'squats', reps: 15, bundle_id: 'bundle-1', bundle_sets: 1 },
		{ id: 2, activity: 'pushups', reps: 10, bundle_id: 'bundle-1', bundle_sets: 1 },
		{ id: 1, activity: 'pullups', reps: 5, bundle_id: 'bundle-1', bundle_sets: 1 },
		{ id: 4, activity: 'burpees', reps: 20, bundle_id: null, bundle_sets: null }
	],
	true
);
assertEqual(grouped.length, 2, 'All filter groups a bundle into one recent row');
assert(grouped[0].kind === 'bundle', 'first grouped row is the bundle');
assertEqual(grouped[0].kind === 'bundle' ? grouped[0].sets : 0, 1, 'grouped bundle keeps set count');

const filtered = groupBodyweightEntriesForRecent(
	[
		{ id: 1, activity: 'pullups', reps: 5, bundle_id: 'bundle-1', bundle_sets: 1 },
		{ id: 4, activity: 'pullups', reps: 8, bundle_id: null, bundle_sets: null }
	],
	false
);
assertEqual(filtered.length, 2, 'activity filter keeps individual pull-up rows');
assert(filtered.every((item) => item.kind === 'single'), 'activity filter does not group bundles');

const dir = mkdtempSync(join(tmpdir(), '1mm-bundle-'));
const db = new Database(join(dir, 'bundle.db'));
db.exec(`
	CREATE TABLE users (
		id TEXT PRIMARY KEY,
		name TEXT NOT NULL,
		email TEXT UNIQUE NOT NULL,
		sport TEXT NOT NULL,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP
	);
`);
db.prepare('INSERT INTO users (id, name, email, sport) VALUES (?, ?, ?, ?)').run(
	'user-1',
	'Bundle Dad',
	'bundle@example.com',
	'Running'
);
applyChallengeMigrations(db);
applyChallengeMigrations(db);

const insertGoal = db.prepare(
	`INSERT INTO bodyweight_goals (user_id, year, activity, tier, annual_target)
	 VALUES (?, ?, ?, ?, ?)`
);
insertGoal.run('user-1', 2026, 'pullups', 'starter', 5000);
insertGoal.run('user-1', 2026, 'pushups', 'starter', 5000);
insertGoal.run('user-1', 2026, 'squats', 'starter', 10000);
assert(!userCanLogBundle(db, 'user-1', 2026), 'individual pull-ups, push-ups, and squats do not unlock the bundle');

let blocked = false;
try {
	insertBundleEntries(db, {
		userId: 'user-1',
		sets: 1,
		date: '2026-06-01',
		time: '07:00',
		timestamp: '2026-06-01T11:00:00.000Z'
	});
} catch {
	blocked = true;
}
assert(blocked, 'bundle insert is rejected without an explicit bundle commitment');

db.prepare(
	`INSERT INTO bodyweight_bundle_commitments
		(user_id, year, pullups_target, pushups_target, squats_target)
	 VALUES (?, ?, ?, ?, ?)`
).run('user-1', 2026, 12000, 24000, 36000);
assert(userCanLogBundle(db, 'user-1', 2026), 'bundle unlocks after the explicit yearly commitment');

const bundleId = insertBundleEntries(db, {
	userId: 'user-1',
	sets: 2,
	date: '2026-06-01',
	time: '07:00',
	timestamp: '2026-06-01T11:00:00.000Z'
});
const rows = db
	.prepare(
		`SELECT id, activity, reps, bundle_id, bundle_sets, entry_timestamp
		 FROM bodyweight_entries WHERE user_id = ? ORDER BY activity`
	)
	.all('user-1') as Array<{
	id: number;
	activity: string;
	reps: number;
	bundle_id: string;
	bundle_sets: number;
	entry_timestamp: string;
}>;
assertEqual(rows.length, 3, 'one bundle writes three bodyweight rows');
assert(
	rows.every((row) => row.bundle_id === bundleId && row.bundle_sets === 2),
	'bundle rows share id, sets, and timestamp'
);
assert(
	rows.every((row) => row.entry_timestamp === '2026-06-01T11:00:00.000Z'),
	'bundle rows share the same timestamp'
);
assertEqual(rows.find((row) => row.activity === 'pullups')?.reps, 10, '2 sets log 10 pull-ups');
assertEqual(rows.find((row) => row.activity === 'pushups')?.reps, 20, '2 sets log 20 push-ups');
assertEqual(rows.find((row) => row.activity === 'squats')?.reps, 30, '2 sets log 30 body squats');

db.prepare(
	`INSERT INTO bodyweight_entries (user_id, activity, reps, entry_date, entry_time, entry_timestamp)
	 VALUES (?, ?, ?, ?, ?, ?)`
).run('user-1', 'pullups', 7, '2026-06-02', '08:00', '2026-06-02T12:00:00.000Z');

let totals = bundleTotals(db, 'user-1', 2026);
assertEqual(totals.pullups, 17, 'bundle pull-ups add to individual pull-up totals');
assertEqual(totals.pushups, 20, 'bundle push-ups count toward push-up totals');
assertEqual(totals.squats, 30, 'bundle squats count toward squat totals');

const pullupPacing = computePacing({
	entries: (
		db
			.prepare(
				`SELECT entry_date, reps FROM bodyweight_entries
				 WHERE user_id = ? AND activity = 'pullups' AND strftime('%Y', entry_date) = '2026'`
			)
			.all('user-1') as Array<{ entry_date: string; reps: number }>
	).map((row) => ({ entry_date: row.entry_date, amount: row.reps })),
	target: 5000,
	year: 2026,
	today: '2026-06-02',
	unit: 'reps'
});
assertEqual(pullupPacing.total, 17, 'Needed/day pacing uses bundle pull-up reps');
assert(pullupPacing.neededPerDay != null && pullupPacing.neededPerDay > 0, 'bundle reps keep Needed/day active');

const updated = updateBundleEntries(db, 'user-1', bundleId, {
	sets: 3,
	date: '2026-06-01',
	time: '07:15',
	timestamp: '2026-06-01T11:15:00.000Z'
});
assert(updated, 'bundle edit updates the linked rows');
totals = bundleTotals(db, 'user-1', 2026);
assertEqual(totals.pullups, 22, 'editing a bundle updates pull-up totals');
assertEqual(totals.pushups, 30, 'editing a bundle updates push-up totals');
assertEqual(totals.squats, 45, 'editing a bundle updates squat totals');

const pullupRow = db
	.prepare(`SELECT id FROM bodyweight_entries WHERE user_id = ? AND activity = 'pullups' AND bundle_id = ?`)
	.get('user-1', bundleId) as { id: number };
const deleted = deleteBodyweightEntry(db, 'user-1', pullupRow.id);
assertEqual(deleted.deleted, 3, 'deleting one bundled row removes the whole bundle');
totals = bundleTotals(db, 'user-1', 2026);
assertEqual(totals.pullups, 7, 'bundle delete leaves unrelated pull-up reps');
assertEqual(totals.pushups, 0, 'bundle delete removes push-up reps');
assertEqual(totals.squats, 0, 'bundle delete removes squat reps');

const leftover = db.prepare('SELECT COUNT(*) as count FROM bodyweight_entries WHERE user_id = ?').get('user-1') as {
	count: number;
};
assertEqual(leftover.count, 1, 'only the standalone pull-up entry remains');

db.close();
rmSync(dir, { recursive: true, force: true });
console.log('bundle logging tests passed');
