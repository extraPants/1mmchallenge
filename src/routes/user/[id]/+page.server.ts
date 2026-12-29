import type { PageServerLoad } from './$types';
import db from '$lib/db';
import { getEasternDate } from '$lib/timezone';
import { getUserId } from '$lib/auth';
import { canViewUser, getViewer, type VisibleUser } from '$lib/access';
import { computePacing, meterPacing } from '$lib/pacing';
import {
	availableYearsForUser,
	getBodyweightAmountEntries,
	getBodyweightEntries,
	getBodyweightGoals,
	getMeterEntriesForYear
} from '$lib/queries';

const empty = (selectedYear: number) => ({
	user: null,
	entries: [],
	bodyweightEntries: [],
	totalMeters: 0,
	percentage: 0,
	barPercent: 0,
	pacing: null,
	bodyweightPacing: [],
	selectedYear,
	availableYears: [] as number[]
});

export const load: PageServerLoad = async (event) => {
	const userId = event.params.id;
	const yearParam = event.url.searchParams.get('year');
	const today = getEasternDate();
	const selectedYear = yearParam ? parseInt(yearParam, 10) : Number(today.slice(0, 4));

	if (!userId) {
		return empty(selectedYear);
	}

	const user = db
		.prepare(
			'SELECT id, name, sport, group_id, show_on_public_leaderboard FROM users WHERE id = ?'
		)
		.get(userId) as VisibleUser | undefined;

	if (!user) {
		return empty(selectedYear);
	}

	const viewer = getViewer(await getUserId(event));
	if (!canViewUser(viewer, user)) {
		return empty(selectedYear);
	}

	const availableYears = availableYearsForUser(userId);
	if (!availableYears.includes(selectedYear)) {
		availableYears.unshift(selectedYear);
	}
	availableYears.sort((a, b) => b - a);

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

	const ordered = getMeterEntriesForYear(userId, selectedYear);
	const pacing = meterPacing(ordered, selectedYear, today);
	const goals = getBodyweightGoals(userId, selectedYear);
	const bodyweightEntries = getBodyweightEntries(userId, { year: selectedYear });
	const bodyweightPacing = goals.map((goal) => ({
		activity: goal.activity,
		tier: goal.tier,
		pacing: computePacing({
			entries: getBodyweightAmountEntries(userId, selectedYear, goal.activity),
			target: goal.annual_target,
			year: selectedYear,
			today,
			unit: 'reps'
		})
	}));

	return {
		user: { id: user.id, name: user.name, sport: user.sport },
		entries,
		bodyweightEntries,
		totalMeters: pacing.total,
		percentage: pacing.percentage,
		barPercent: pacing.barPercent,
		pacing,
		bodyweightPacing,
		selectedYear,
		availableYears
	};
};
