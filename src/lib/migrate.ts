import type { Database } from 'better-sqlite3';
import { normalizeEmail } from './email';

type ColumnInfo = { name: string };

function columnNames(db: Database, table: string): Set<string> {
	const info = db.prepare(`PRAGMA table_info(${table})`).all() as ColumnInfo[];
	return new Set(info.map((col) => col.name));
}

function addColumnIfMissing(db: Database, table: string, column: string, definition: string): boolean {
	if (columnNames(db, table).has(column)) return false;
	db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
	return true;
}

function parseAdminEmails(raw: string | undefined): string[] {
	if (!raw) return [];
	return raw
		.split(',')
		.map((value) => normalizeEmail(value))
		.filter((value): value is string => Boolean(value));
}

export function applyChallengeMigrations(db: Database, adminEmailsRaw?: string): void {
	db.exec(`
		CREATE TABLE IF NOT EXISTS groups (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL UNIQUE,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP
		);

		CREATE TABLE IF NOT EXISTS bodyweight_goals (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			user_id TEXT NOT NULL,
			year INTEGER NOT NULL,
			activity TEXT NOT NULL,
			tier TEXT NOT NULL,
			annual_target INTEGER NOT NULL,
			UNIQUE(user_id, year, activity),
			FOREIGN KEY (user_id) REFERENCES users(id)
		);

		CREATE TABLE IF NOT EXISTS bodyweight_entries (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			user_id TEXT NOT NULL,
			activity TEXT NOT NULL,
			reps INTEGER NOT NULL,
			entry_date DATE NOT NULL,
			entry_time TIME,
			entry_timestamp DATETIME NOT NULL,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			bundle_id TEXT,
			bundle_sets INTEGER,
			FOREIGN KEY (user_id) REFERENCES users(id)
		);

		CREATE TABLE IF NOT EXISTS bodyweight_bundle_commitments (
			user_id TEXT NOT NULL,
			year INTEGER NOT NULL,
			pullups_target INTEGER NOT NULL,
			pushups_target INTEGER NOT NULL,
			squats_target INTEGER NOT NULL,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			PRIMARY KEY (user_id, year),
			FOREIGN KEY (user_id) REFERENCES users(id)
		);

		CREATE TABLE IF NOT EXISTS google_link_pending (
			id TEXT PRIMARY KEY,
			user_id TEXT NOT NULL,
			google_id TEXT NOT NULL,
			email TEXT NOT NULL,
			expires_at INTEGER NOT NULL,
			FOREIGN KEY (user_id) REFERENCES users(id)
		);
	`);

	const addedAdmin = addColumnIfMissing(db, 'users', 'is_admin', 'INTEGER NOT NULL DEFAULT 0');
	const addedGroupId = addColumnIfMissing(db, 'users', 'group_id', 'INTEGER');
	const addedPublic = addColumnIfMissing(
		db,
		'users',
		'show_on_public_leaderboard',
		'INTEGER NOT NULL DEFAULT 0'
	);

	addColumnIfMissing(db, 'bodyweight_entries', 'bundle_id', 'TEXT');
	addColumnIfMissing(db, 'bodyweight_entries', 'bundle_sets', 'INTEGER');

	db.exec(`
		CREATE INDEX IF NOT EXISTS idx_users_group_id ON users(group_id);
		CREATE INDEX IF NOT EXISTS idx_bodyweight_goals_user_year ON bodyweight_goals(user_id, year);
		CREATE INDEX IF NOT EXISTS idx_bodyweight_entries_user_id ON bodyweight_entries(user_id);
		CREATE INDEX IF NOT EXISTS idx_bodyweight_entries_activity_date ON bodyweight_entries(activity, entry_date);
		CREATE INDEX IF NOT EXISTS idx_bodyweight_entries_bundle_id ON bodyweight_entries(bundle_id);
	`);

	if (addedPublic) {
		db.exec('UPDATE users SET show_on_public_leaderboard = 1');
	}

	if (addedGroupId) {
		const userCount = (db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number }).count;
		if (userCount > 0) {
			db.prepare('INSERT OR IGNORE INTO groups (name) VALUES (?)').run('Dads');
			const dads = db.prepare('SELECT id FROM groups WHERE name = ?').get('Dads') as { id: number };
			db.prepare('UPDATE users SET group_id = ? WHERE group_id IS NULL').run(dads.id);
		}
	}

	if (addedAdmin || addedGroupId || addedPublic) {
		console.log('Applied groups, admin, and public leaderboard migrations.');
	}

	const emails = parseAdminEmails(adminEmailsRaw);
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
			console.log('No admin found and ADMIN_EMAILS is unset; promoted the earliest user to admin.');
		}
	}
}
