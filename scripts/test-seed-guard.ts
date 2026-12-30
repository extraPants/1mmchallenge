import Database from 'better-sqlite3';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyChallengeMigrations } from '../src/lib/migrate.ts';
import { seedDemoData, shouldSeedDemoData } from '../src/lib/seed-demo.ts';

function assert(condition: unknown, message: string): void {
	if (!condition) throw new Error(message);
}

assert(shouldSeedDemoData({}) === false, 'production default must not seed');
assert(shouldSeedDemoData({ seedDemoData: '1' }) === true, 'SEED_DEMO_DATA=1 enables seed');

const dir = mkdtempSync(join(tmpdir(), '1mm-seed-'));
const db = new Database(join(dir, 'preview.db'));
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
`);
applyChallengeMigrations(db);
assert(seedDemoData(db, undefined) === false, 'seed requires a password from the environment');
assert(seedDemoData(db, 'preview-pass') === true, 'empty database should seed');
assert(seedDemoData(db, 'preview-pass') === false, 'seed must be idempotent');

const groups = db.prepare('SELECT name FROM groups ORDER BY name').all() as Array<{ name: string }>;
const users = db.prepare('SELECT email, is_admin, group_id, show_on_public_leaderboard FROM users').all() as Array<{
	email: string;
	is_admin: number;
	group_id: number | null;
	show_on_public_leaderboard: number;
}>;
const publicUsers = users.filter((user) => user.show_on_public_leaderboard === 1);
const unassigned = users.filter((user) => user.group_id == null);
assert(groups.map((group) => group.name).join(',') === 'Dads,Kids,Moms', 'three demo groups');
assert(users.some((user) => user.email === 'admin@demo.local' && user.is_admin === 1), 'demo admin exists');
assert(publicUsers.length >= 4, 'public leaderboard has sample users');
assert(unassigned.length >= 2, 'unassigned hidden users exist');
assert(
	(db.prepare('SELECT COUNT(*) as count FROM progress_entries').get() as { count: number }).count > 50,
	'meter history exists'
);
assert(
	(db.prepare('SELECT COUNT(*) as count FROM bodyweight_entries').get() as { count: number }).count > 20,
	'bodyweight history exists'
);

db.close();
rmSync(dir, { recursive: true, force: true });
console.log('seed guard tests passed');
