import type { Database } from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import { addIsoDays } from './goal';
import {
	annualTargetForTier,
	type BodyweightActivity,
	type BodyweightTier
} from './bodyweight';
import { combineEasternDateTime, getEasternDate } from './timezone';


type DemoUser = {
	id: string;
	name: string;
	email: string;
	sport: string;
	group: 'Dads' | 'Moms' | 'Kids' | null;
	public: boolean;
	admin: boolean;
	meterTarget: number;
	recentBias: 'strong-week' | 'quiet-week' | 'steady' | 'quiet-month';
	bodyweight: Array<{
		activity: BodyweightActivity;
		tier: BodyweightTier;
		customTarget?: number;
		progress: number;
	}>;
};

const DEMO_USERS: DemoUser[] = [
	{
		id: 'demo-admin',
		name: 'Demo Admin',
		email: 'admin@demo.local',
		sport: 'Running',
		group: 'Dads',
		public: true,
		admin: true,
		meterTarget: 1_020_000,
		recentBias: 'steady',
		bodyweight: [
			{ activity: 'pullups', tier: 'standard', progress: 0.92 },
			{ activity: 'burpees', tier: 'starter', progress: 1.05 }
		]
	},
	{
		id: 'demo-dad-ben',
		name: 'Ben Cole',
		email: 'ben.cole@demo.local',
		sport: 'Rowing',
		group: 'Dads',
		public: true,
		admin: false,
		meterTarget: 742_000,
		recentBias: 'strong-week',
		bodyweight: [
			{ activity: 'pushups', tier: 'stretch', progress: 0.81 },
			{ activity: 'squats', tier: 'standard', progress: 0.74 }
		]
	},
	{
		id: 'demo-dad-chris',
		name: 'Chris Nguyen',
		email: 'chris.nguyen@demo.local',
		sport: 'Cycling',
		group: 'Dads',
		public: true,
		admin: false,
		meterTarget: 868_500,
		recentBias: 'quiet-week',
		bodyweight: [{ activity: 'pullups', tier: 'stretch', progress: 0.88 }]
	},
	{
		id: 'demo-dad-drew',
		name: 'Drew Patel',
		email: 'drew.patel@demo.local',
		sport: 'Rucking',
		group: 'Dads',
		public: true,
		admin: false,
		meterTarget: 511_200,
		recentBias: 'quiet-month',
		bodyweight: [{ activity: 'burpees', tier: 'standard', progress: 0.63 }]
	},
	{
		id: 'demo-mom-elena',
		name: 'Elena Ruiz',
		email: 'elena.ruiz@demo.local',
		sport: 'Running',
		group: 'Moms',
		public: false,
		admin: false,
		meterTarget: 690_400,
		recentBias: 'steady',
		bodyweight: [
			{ activity: 'squats', tier: 'starter', progress: 0.97 },
			{ activity: 'pushups', tier: 'standard', progress: 0.7 }
		]
	},
	{
		id: 'demo-mom-farah',
		name: 'Farah Khan',
		email: 'farah.khan@demo.local',
		sport: 'Swimming',
		group: 'Moms',
		public: false,
		admin: false,
		meterTarget: 455_800,
		recentBias: 'strong-week',
		bodyweight: [{ activity: 'burpees', tier: 'starter', progress: 0.79 }]
	},
	{
		id: 'demo-mom-gina',
		name: 'Gina Walsh',
		email: 'gina.walsh@demo.local',
		sport: 'Run_Walk_int',
		group: 'Moms',
		public: true,
		admin: false,
		meterTarget: 812_000,
		recentBias: 'steady',
		bodyweight: [{ activity: 'pullups', tier: 'custom', customTarget: 1800, progress: 0.84 }]
	},
	{
		id: 'demo-kid-harper',
		name: 'Harper Cole',
		email: 'harper.cole@demo.local',
		sport: 'Running',
		group: 'Kids',
		public: false,
		admin: false,
		meterTarget: 286_400,
		recentBias: 'strong-week',
		bodyweight: [
			{ activity: 'pushups', tier: 'starter', progress: 0.9 },
			{ activity: 'squats', tier: 'starter', progress: 0.86 }
		]
	},
	{
		id: 'demo-kid-jules',
		name: 'Jules Nguyen',
		email: 'jules.nguyen@demo.local',
		sport: 'Cycling',
		group: 'Kids',
		public: false,
		admin: false,
		meterTarget: 198_750,
		recentBias: 'quiet-week',
		bodyweight: [{ activity: 'burpees', tier: 'starter', progress: 0.71 }]
	},
	{
		id: 'demo-kid-kai',
		name: 'Kai Patel',
		email: 'kai.patel@demo.local',
		sport: 'Other',
		group: 'Kids',
		public: false,
		admin: false,
		meterTarget: 341_900,
		recentBias: 'steady',
		bodyweight: [{ activity: 'squats', tier: 'custom', customTarget: 5000, progress: 0.68 }]
	},
	{
		id: 'demo-new-morgan',
		name: 'Morgan Lee',
		email: 'morgan.lee@demo.local',
		sport: 'Running',
		group: null,
		public: false,
		admin: false,
		meterTarget: 42_300,
		recentBias: 'steady',
		bodyweight: []
	},
	{
		id: 'demo-new-riley',
		name: 'Riley Shaw',
		email: 'riley.shaw@demo.local',
		sport: 'Rowing',
		group: null,
		public: false,
		admin: false,
		meterTarget: 18_640,
		recentBias: 'strong-week',
		bodyweight: [{ activity: 'pushups', tier: 'starter', progress: 0.22 }]
	}
];

function eachDate(start: string, end: string, stepDays: number): string[] {
	const dates: string[] = [];
	for (let date = start; date <= end; date = addIsoDays(date, stepDays)) {
		dates.push(date);
	}
	if (dates[dates.length - 1] !== end) dates.push(end);
	return dates;
}

function weightForDate(date: string, today: string, bias: DemoUser['recentBias']): number {
	const weekStart = addIsoDays(today, -6);
	const monthStart = addIsoDays(today, -29);
	if (bias === 'quiet-week' && date >= weekStart) return 0.15;
	if (bias === 'quiet-month' && date >= monthStart) return 0.2;
	if (bias === 'strong-week' && date >= weekStart) return 2.4;
	if (date >= monthStart) return 1.25;
	return 1;
}

function distribute(total: number, dates: string[], today: string, bias: DemoUser['recentBias']): number[] {
	const weights = dates.map((date) => weightForDate(date, today, bias));
	const weightSum = weights.reduce((sum, weight) => sum + weight, 0) || 1;
	const raw = weights.map((weight) => Math.max(0, Math.round((total * weight) / weightSum)));
	const drift = total - raw.reduce((sum, value) => sum + value, 0);
	raw[raw.length - 1] = Math.max(1, raw[raw.length - 1] + drift);
	return raw;
}

export function shouldSeedDemoData(options: { seedDemoData?: string }): boolean {
	return options.seedDemoData === '1';
}

export function seedDemoData(db: Database, password: string | undefined): boolean {
	const userCount = (db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number }).count;
	if (userCount > 0) {
		return false;
	}
	if (!password || password.length < 6 || password.length > 128) {
		console.warn('Demo seed skipped: set SEED_DEMO_PASSWORD to a password of 6-128 characters.');
		return false;
	}

	const today = getEasternDate();
	const year = Number(today.slice(0, 4));
	const yearStart = `${year}-01-03`;
	const passwordHash = bcrypt.hashSync(password, 10);

	db.exec('BEGIN TRANSACTION');
	try {
		const insertGroup = db.prepare('INSERT OR IGNORE INTO groups (name) VALUES (?)');
		for (const name of ['Dads', 'Moms', 'Kids']) insertGroup.run(name);
		const groupIds = Object.fromEntries(
			(db.prepare('SELECT id, name FROM groups').all() as Array<{ id: number; name: string }>).map(
				(group) => [group.name, group.id]
			)
		) as Record<string, number>;

		const insertUser = db.prepare(
			`INSERT INTO users (id, name, email, sport, password_hash, is_admin, group_id, show_on_public_leaderboard, created_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
		);
		const insertMeters = db.prepare(
			`INSERT INTO progress_entries (user_id, meters, entry_date, entry_time, entry_timestamp)
			 VALUES (?, ?, ?, ?, ?)`
		);
		const insertGoal = db.prepare(
			`INSERT INTO bodyweight_goals (user_id, year, activity, tier, annual_target)
			 VALUES (?, ?, ?, ?, ?)`
		);
		const insertReps = db.prepare(
			`INSERT INTO bodyweight_entries (user_id, activity, reps, entry_date, entry_time, entry_timestamp)
			 VALUES (?, ?, ?, ?, ?, ?)`
		);

		for (const [index, user] of DEMO_USERS.entries()) {
			insertUser.run(
				user.id,
				user.name,
				user.email,
				user.sport,
				passwordHash,
				user.admin ? 1 : 0,
				user.group ? groupIds[user.group] : null,
				user.public ? 1 : 0,
				`${year}-01-${String(Math.min(index + 1, 28)).padStart(2, '0')} 12:00:00`
			);

			const meterDates = eachDate(yearStart, today, user.recentBias === 'quiet-month' ? 6 : 4);
			const meterAmounts = distribute(user.meterTarget, meterDates, today, user.recentBias);
			for (const [entryIndex, date] of meterDates.entries()) {
				const meters = meterAmounts[entryIndex];
				if (meters <= 0) continue;
				const time = entryIndex % 2 === 0 ? '06:45' : '18:10';
				insertMeters.run(user.id, meters, date, time, combineEasternDateTime(date, time));
			}

			for (const goal of user.bodyweight) {
				const annualTarget =
					goal.tier === 'custom'
						? goal.customTarget ?? 1000
						: annualTargetForTier(goal.activity, goal.tier, year);
				insertGoal.run(user.id, year, goal.activity, goal.tier, annualTarget);

				const repTotal = Math.max(1, Math.round(annualTarget * goal.progress));
				const repDates = eachDate(yearStart, today, 5);
				const repAmounts = distribute(repTotal, repDates, today, user.recentBias);
				for (const [entryIndex, date] of repDates.entries()) {
					const reps = Math.max(0, repAmounts[entryIndex]);
					if (reps <= 0) continue;
					const time = entryIndex % 2 === 0 ? '07:15' : '19:05';
					insertReps.run(user.id, goal.activity, reps, date, time, combineEasternDateTime(date, time));
					if (entryIndex % 7 === 0) {
						insertReps.run(
							user.id,
							goal.activity,
							Math.max(1, Math.round(reps / 3)),
							date,
							'12:20',
							combineEasternDateTime(date, '12:20')
						);
					}
				}
			}
		}

		db.exec('COMMIT');
		console.log('Seeded demo challenge data for preview.');
		return true;
	} catch (error) {
		db.exec('ROLLBACK');
		throw error;
	}
}
