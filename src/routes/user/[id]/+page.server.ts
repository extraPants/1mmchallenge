import type { PageServerLoad } from './$types';
import db from '$lib/db';
import { getEasternDate } from '$lib/timezone';
import { GOAL_METERS, addIsoDays, estimateCompletion, goalReachedOn, yearPace } from '$lib/goal';

export const load: PageServerLoad = async (event) => {
	const userId = event.params.id;
	const yearParam = event.url.searchParams.get('year');
	const selectedYear = yearParam ? parseInt(yearParam, 10) : new Date().getFullYear();
	
	if (!userId) {
		return {
			user: null,
			entries: [],
			totalMeters: 0,
			percentage: 0,
			barPercent: 0,
			dailyAverage: 0,
			finishedOn: null,
			estimatedCompletion: null,
			paces: { year: 0, week: 0, month: 0 },
			estimates: { year: null, week: null, month: null },
			selectedYear,
			availableYears: []
		};
	}

	const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
		| {
				id: string;
				name: string;
				email: string;
				sport: string;
				created_at: string;
		  }
		| undefined;

	if (!user) {
		return {
			user: null,
			entries: [],
			totalMeters: 0,
			percentage: 0,
			barPercent: 0,
			dailyAverage: 0,
			finishedOn: null,
			estimatedCompletion: null,
			paces: { year: 0, week: 0, month: 0 },
			estimates: { year: null, week: null, month: null },
			selectedYear,
			availableYears: []
		};
	}

	// Get available years from entries
	const yearRows = db
		.prepare(
			"SELECT DISTINCT strftime('%Y', entry_date) as year FROM progress_entries WHERE user_id = ? ORDER BY year DESC"
		)
		.all(userId) as Array<{ year: string }>;
	
	const availableYears = yearRows.map((row) => parseInt(row.year, 10));

	// Get progress entries for selected year
	const entries = db
		.prepare(
			"SELECT * FROM progress_entries WHERE user_id = ? AND strftime('%Y', entry_date) = ? ORDER BY entry_timestamp DESC, created_at DESC"
		)
		.all(userId, String(selectedYear)) as Array<{
		id: number;
		user_id: string;
		meters: number;
		entry_date: string;
		entry_time: string | null;
		entry_timestamp: string | null;
		created_at: string;
	}>;

	// Calculate total progress for selected year
	const progress = db
		.prepare("SELECT SUM(meters) as total FROM progress_entries WHERE user_id = ? AND strftime('%Y', entry_date) = ?")
		.get(userId, String(selectedYear)) as { total: number | null };

	const totalMeters = progress.total || 0;
	const percentage = (totalMeters / GOAL_METERS) * 100;

	const ordered = db
		.prepare(
			`SELECT entry_date, meters FROM progress_entries
			 WHERE user_id = ? AND strftime('%Y', entry_date) = ?
			 ORDER BY entry_date ASC, entry_timestamp ASC, id ASC`
		)
		.all(userId, String(selectedYear)) as Array<{ entry_date: string; meters: number }>;

	const dailyAverage =
		ordered.length > 0
			? yearPace(totalMeters, ordered[0].entry_date, ordered[ordered.length - 1].entry_date)
			: 0;
	const finishedOn = goalReachedOn(ordered);
	const today = getEasternDate();
	const currentYear = Number(today.slice(0, 4));
	const windowEnd = selectedYear === currentYear ? today : `${selectedYear}-12-31`;
	const windowTotal = (start: string) =>
		ordered
			.filter((entry) => entry.entry_date >= start && entry.entry_date <= windowEnd)
			.reduce((sum, entry) => sum + entry.meters, 0);
	const weekPace = windowTotal(addIsoDays(windowEnd, -6)) / 7;
	const monthPace = windowTotal(addIsoDays(windowEnd, -29)) / 30;
	const canEstimate = !finishedOn && selectedYear === currentYear;

	return {
		user,
		entries,
		totalMeters,
		percentage,
		barPercent: Math.min(100, percentage),
		dailyAverage: Math.round(dailyAverage),
		finishedOn,
		estimatedCompletion: canEstimate ? estimateCompletion(totalMeters, dailyAverage, today) : null,
		paces: {
			year: Math.round(dailyAverage),
			week: Math.round(weekPace),
			month: Math.round(monthPace)
		},
		estimates: {
			year: canEstimate ? estimateCompletion(totalMeters, dailyAverage, today) : null,
			week: canEstimate ? estimateCompletion(totalMeters, weekPace, today) : null,
			month: canEstimate ? estimateCompletion(totalMeters, monthPace, today) : null
		},
		selectedYear,
		availableYears
	};
};

