import Database from 'better-sqlite3';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyChallengeMigrations } from '../src/lib/migrate.ts';

function assert(condition: unknown, message: string): void {
	if (!condition) {
		throw new Error(message);
	}
}

const dir = mkdtempSync(join(tmpdir(), '1mm-migrate-'));
const dbPath = join(dir, 'legacy.db');
const db = new Database(dbPath);

db.exec(`
	CREATE TABLE users (
		id TEXT PRIMARY KEY,
		name TEXT NOT NULL,
		email TEXT UNIQUE NOT NULL,
		sport TEXT NOT NULL,
		password_hash TEXT,
		google_id TEXT UNIQUE,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP
	);
	CREATE TABLE progress_entries (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id TEXT NOT NULL,
		meters INTEGER NOT NULL,
		entry_date DATE NOT NULL,
		entry_time TIME,
		entry_timestamp DATETIME NOT NULL,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP
	);
	CREATE TABLE bodyweight_entries (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id TEXT NOT NULL,
		activity TEXT NOT NULL,
		reps INTEGER NOT NULL,
		entry_date DATE NOT NULL,
		entry_time TIME,
		entry_timestamp DATETIME NOT NULL,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP
	);
`);

db.prepare(
	'INSERT INTO users (id, name, email, sport, created_at) VALUES (?, ?, ?, ?, ?)'
).run('user-1', 'Dad One', 'dad1@example.com', 'Running', '2025-01-01 00:00:00');
db.prepare(
	'INSERT INTO users (id, name, email, sport, created_at) VALUES (?, ?, ?, ?, ?)'
).run('user-2', 'Dad Two', 'dad2@example.com', 'Rowing', '2025-01-02 00:00:00');
db.prepare(
	`INSERT INTO progress_entries (user_id, meters, entry_date, entry_time, entry_timestamp)
	 VALUES (?, ?, ?, ?, ?)`
).run('user-1', 5000, '2026-01-02', '07:00', '2026-01-02T12:00:00.000Z');
db.prepare(
	`INSERT INTO bodyweight_entries (user_id, activity, reps, entry_date, entry_time, entry_timestamp)
	 VALUES (?, ?, ?, ?, ?, ?)`
).run('user-1', 'pullups', 12, '2026-01-02', '07:10', '2026-01-02T12:10:00.000Z');

applyChallengeMigrations(db);
applyChallengeMigrations(db);

const users = db.prepare('SELECT id, group_id, show_on_public_leaderboard, is_admin FROM users ORDER BY id').all() as Array<{
	id: string;
	group_id: number | null;
	show_on_public_leaderboard: number;
	is_admin: number;
}>;
const groups = db.prepare('SELECT name FROM groups').all() as Array<{ name: string }>;
const entries = db.prepare('SELECT meters FROM progress_entries').all() as Array<{ meters: number }>;
const bodyweightColumns = db.prepare('PRAGMA table_info(bodyweight_entries)').all() as Array<{ name: string }>;
const legacyReps = db.prepare('SELECT reps, bundle_id, bundle_sets FROM bodyweight_entries').get() as {
	reps: number;
	bundle_id: string | null;
	bundle_sets: number | null;
};
const dads = db.prepare('SELECT id FROM groups WHERE name = ?').get('Dads') as { id: number };

assert(groups.some((group) => group.name === 'Dads'), 'Dads group should be seeded');
assert(users.every((user) => user.group_id === dads.id), 'existing users should join Dads');
assert(users.every((user) => user.show_on_public_leaderboard === 1), 'existing users stay public');
assert(users[0].is_admin === 1, 'earliest user should become admin when ADMIN_EMAILS is unset');
assert(entries[0].meters === 5000, 'existing progress entries must be preserved');
assert(
	bodyweightColumns.some((column) => column.name === 'bundle_id') &&
		bodyweightColumns.some((column) => column.name === 'bundle_sets'),
	'bodyweight entries should gain nullable bundle columns'
);
assert(legacyReps.reps === 12, 'existing bodyweight entries must be preserved');
assert(legacyReps.bundle_id == null && legacyReps.bundle_sets == null, 'legacy bodyweight rows stay unbundled');
const bundleTable = db
	.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'bodyweight_bundle_commitments'")
	.get() as { name: string } | undefined;
assert(bundleTable?.name === 'bodyweight_bundle_commitments', 'bundle commitment table should be created');

db.prepare(
	`INSERT INTO users (id, name, email, sport, is_admin, group_id, show_on_public_leaderboard)
	 VALUES (?, ?, ?, ?, 0, NULL, 0)`
).run('user-3', 'New Kid', 'kid@example.com', 'Running');

applyChallengeMigrations(db, 'dad2@example.com');
const newbie = db.prepare('SELECT group_id, show_on_public_leaderboard FROM users WHERE id = ?').get('user-3') as {
	group_id: number | null;
	show_on_public_leaderboard: number;
};
const dadTwo = db.prepare('SELECT is_admin FROM users WHERE id = ?').get('user-2') as { is_admin: number };
assert(newbie.group_id == null, 'new users stay unassigned');
assert(newbie.show_on_public_leaderboard === 0, 'new users stay hidden from the public board');
assert(dadTwo.is_admin === 1, 'ADMIN_EMAILS should grant admin');

db.close();
rmSync(dir, { recursive: true, force: true });
console.log('migration tests passed');
