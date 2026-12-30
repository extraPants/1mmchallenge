import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import bcrypt from 'bcryptjs';
import Database from 'better-sqlite3';
import { isFirstMeterEntryOfYear } from '../src/lib/first-entry.ts';
import { applyChallengeMigrations } from '../src/lib/migrate.ts';

function assert(condition: unknown, message: string): void {
	if (!condition) throw new Error(message);
}

async function waitFor(url: string, timeoutMs = 20000): Promise<void> {
	const start = Date.now();
	while (Date.now() - start < timeoutMs) {
		try {
			const res = await fetch(url);
			if (res.ok || res.status === 302 || res.status === 303) return;
		} catch {
			// Server is still starting.
		}
		await new Promise((resolve) => setTimeout(resolve, 250));
	}
	throw new Error(`Timed out waiting for ${url}`);
}

function cookieHeader(response: Response): string {
	const cookies = response.headers.getSetCookie?.() ?? [];
	return cookies.map((cookie) => cookie.split(';')[0]).join('; ');
}

const dir = mkdtempSync(join(tmpdir(), '1mm-2027-'));
const dbPath = join(dir, 'challenge.db');
const port = 5197;
const origin = `http://127.0.0.1:${port}`;
let server: ChildProcess | null = null;

try {
	if (!existsSync('build/index.js')) {
		throw new Error('build/index.js is missing; run npm run build before this test');
	}

	server = spawn('node', ['build/index.js'], {
		cwd: process.cwd(),
		env: {
			...process.env,
			DATABASE_PATH: dbPath,
			CHALLENGE_TODAY: '2027-01-01',
			PORT: String(port),
			HOST: '127.0.0.1',
			ORIGIN: origin,
			SEED_DEMO_DATA: ''
		},
		stdio: ['ignore', 'pipe', 'pipe']
	});

	let serverLog = '';
	server.stdout?.on('data', (chunk) => {
		serverLog += String(chunk);
	});
	server.stderr?.on('data', (chunk) => {
		serverLog += String(chunk);
	});

	await waitFor(`${origin}/login`);

	const db = new Database(dbPath);
	applyChallengeMigrations(db);
	const passwordHash = await bcrypt.hash('first-entry-2027', 10);
	db.prepare(
		`INSERT INTO users (id, name, email, sport, password_hash, is_admin, group_id, show_on_public_leaderboard)
		 VALUES (?, ?, ?, ?, ?, 0, NULL, 1)`
	).run('user-2026', 'Year Switch Dad', 'year.switch@example.com', 'Rowing', passwordHash);
	db.prepare(
		`INSERT INTO progress_entries (user_id, meters, entry_date, entry_time, entry_timestamp)
		 VALUES (?, ?, ?, ?, ?)`
	).run('user-2026', 8400, '2026-06-15', '07:00', '2026-06-15T11:00:00.000Z');
	db.prepare(
		`INSERT INTO bodyweight_goals (user_id, year, activity, tier, annual_target)
		 VALUES (?, ?, ?, ?, ?)`
	).run('user-2026', 2026, 'pullups', 'standard', 10000);
	db.prepare(
		`INSERT INTO bodyweight_entries (user_id, activity, reps, entry_date, entry_time, entry_timestamp)
		 VALUES (?, ?, ?, ?, ?, ?)`
	).run('user-2026', 'pullups', 22, '2026-06-15', '07:10', '2026-06-15T11:10:00.000Z');

	assert(isFirstMeterEntryOfYear(db, 'user-2026', 2027), '2027 should start with no meter entries');
	assert(!isFirstMeterEntryOfYear(db, 'user-2026', 2026), '2026 history should still count as logged');

	const login = await fetch(`${origin}/api/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', Origin: origin },
		body: JSON.stringify({ email: 'year.switch@example.com', password: 'first-entry-2027' })
	});
	assert(login.ok, `login failed: ${login.status} ${await login.text()}`);
	const cookie = cookieHeader(login);
	assert(cookie.includes('auth_session') || cookie.length > 0, 'login should set a session cookie');

	const progress = await fetch(`${origin}/progress`, { headers: { cookie } });
	const html = await progress.text();
	assert(progress.ok, `progress page failed: ${progress.status}`);
	assert(html.includes('first meter entry for 2027'), 'Jan 1 2027 should show the first-entry sport prompt');
	assert(html.includes('Optional bodyweight challenges (2027)'), 'Jan 1 2027 should show 2027 bodyweight commitments');
	assert(html.includes('5/10/15 Bundle'), 'first-entry screen should offer the 5/10/15 Bundle');
	assert(html.includes('12,000 pull-ups') || html.includes('12,000'), 'recommended 12k pull-up bundle goal should be visible');
	assert(html.includes('24,000'), 'recommended 24k push-up bundle goal should be visible');
	assert(html.includes('36,000'), 'recommended 36k squat bundle goal should be visible');
	assert(html.includes('Burpees'), 'individual burpees option should remain available');
	assert(!html.includes('8,400m') && !html.includes('8400m'), '2026 meter history should not appear as a 2027 recent entry');

	const meters2026 = db.prepare("SELECT meters FROM progress_entries WHERE user_id = ? AND entry_date = '2026-06-15'").get(
		'user-2026'
	) as { meters: number };
	const reps2026 = db
		.prepare("SELECT reps FROM bodyweight_entries WHERE user_id = ? AND entry_date = '2026-06-15'")
		.get('user-2026') as { reps: number };
	assert(meters2026.meters === 8400, 'loading 2027 progress must not delete 2026 meter history');
	assert(reps2026.reps === 22, 'loading 2027 progress must not delete 2026 bodyweight history');

	const save = await fetch(`${origin}/api/bodyweight/goals`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', cookie, Origin: origin },
		body: JSON.stringify({
			year: 2027,
			bundleOptedIn: true,
			bundleTargets: { pullups: 12000, pushups: 24000, squats: 36000 },
			goals: [
				{ activity: 'pullups', optedIn: true, tier: 'custom', annualTarget: 12000 },
				{ activity: 'pushups', optedIn: true, tier: 'custom', annualTarget: 24000 },
				{ activity: 'squats', optedIn: true, tier: 'custom', annualTarget: 36000 },
				{ activity: 'burpees', optedIn: false, tier: 'starter', annualTarget: 5000 }
			]
		})
	});
	assert(save.ok, `saving 2027 bundle commitment failed: ${save.status} ${await save.text()}`);

	const bundleRow = db
		.prepare('SELECT pullups_target, pushups_target, squats_target FROM bodyweight_bundle_commitments WHERE user_id = ? AND year = 2027')
		.get('user-2026') as { pullups_target: number; pushups_target: number; squats_target: number };
	assert(bundleRow.pullups_target === 12000 && bundleRow.pushups_target === 24000 && bundleRow.squats_target === 36000, '2027 bundle commitment should persist');

	const goals2026 = db.prepare('SELECT annual_target FROM bodyweight_goals WHERE user_id = ? AND year = 2026').get('user-2026') as {
		annual_target: number;
	};
	assert(goals2026.annual_target === 10000, 'saving 2027 commitments must leave 2026 goals in place');
	assert(
		(db.prepare("SELECT COUNT(*) as count FROM progress_entries WHERE user_id = ? AND strftime('%Y', entry_date) = '2026'").get(
			'user-2026'
		) as { count: number }).count === 1,
		'2026 meter entries must remain after the 2027 commitment save'
	);

	const afterSave = await fetch(`${origin}/progress`, { headers: { cookie } });
	const afterHtml = await afterSave.text();
	const sportIndex = afterHtml.indexOf('>Rowing<');
	const bundleIndex = afterHtml.indexOf('>5/10/15 Bundle<');
	const pullupIndex = afterHtml.indexOf('>Pull-ups<');
	assert(sportIndex >= 0 && bundleIndex > sportIndex, 'Bundle pill should appear after the sport');
	assert(pullupIndex > bundleIndex, 'Bundle pill should sit before the individual activity pills');

	db.prepare(
		`INSERT INTO users (id, name, email, sport, password_hash, is_admin, group_id, show_on_public_leaderboard)
		 VALUES (?, ?, ?, ?, ?, 0, NULL, 1)`
	).run('user-solo', 'Solo Three', 'solo.three@example.com', 'Running', passwordHash);
	db.prepare(
		`INSERT INTO progress_entries (user_id, meters, entry_date, entry_time, entry_timestamp)
		 VALUES (?, ?, ?, ?, ?)`
	).run('user-solo', 1000, '2027-01-01', '08:00', '2027-01-01T13:00:00.000Z');
	for (const activity of ['pullups', 'pushups', 'squats'] as const) {
		db.prepare(
			`INSERT INTO bodyweight_goals (user_id, year, activity, tier, annual_target)
			 VALUES (?, ?, ?, ?, ?)`
		).run('user-solo', 2027, activity, 'starter', activity === 'squats' ? 10000 : 5000);
	}

	const soloLogin = await fetch(`${origin}/api/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', Origin: origin },
		body: JSON.stringify({ email: 'solo.three@example.com', password: 'first-entry-2027' })
	});
	assert(soloLogin.ok, 'solo user login failed');
	const soloProgress = await fetch(`${origin}/progress`, { headers: { cookie: cookieHeader(soloLogin) } });
	const soloHtml = await soloProgress.text();
	assert(soloHtml.includes('>Pull-ups<') && soloHtml.includes('>Push-ups<') && soloHtml.includes('>Body squats<'), 'individual pills should show');
	assert(!soloHtml.includes('>5/10/15 Bundle<'), 'Bundle pill must stay hidden without an explicit bundle commitment');

	db.close();
	console.log('2027 first-entry tests passed');
} catch (error) {
	console.error(error);
	process.exitCode = 1;
} finally {
	if (server) {
		server.kill('SIGTERM');
	}
	rmSync(dir, { recursive: true, force: true });
}
