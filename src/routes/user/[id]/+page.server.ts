import type { PageServerLoad } from './$types';
import db from '$lib/db';
import { getEasternDate } from '$lib/timezone';
import { getUserId } from '$lib/auth';
import { canViewUser, getViewer, type VisibleUser } from '$lib/access';
import { loadAthleteInsights } from '$lib/dashboard';
import { availableYearsForUser, getBodyweightEntries } from '$lib/queries';

const empty = (selectedYear: number) => ({
	user: null,
	entries: [],
	bodyweightEntries: [],
	pacing: null,
	bodyweightPacing: [],
	selectedYear,
	availableYears: [] as number[],
	groupName: null as string | null,
	cohortLabel: 'Public',
	hasBodyweightComparison: false,
	meterComparisons: null,
	repComparisons: null,
	meterMonthly: [],
	meterWeekly: [],
	repMonthly: [],
	repWeekly: [],
	neededLabel: '—',
	paceLabel: '—'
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

	const insights = loadAthleteInsights(user, selectedYear, today);
	const bodyweightEntries = getBodyweightEntries(userId, { year: selectedYear });

	return {
		user: {
			id: user.id,
			name: user.name,
			sport: user.sport,
			groupName: insights.groupName
		},
		entries,
		bodyweightEntries,
		pacing: insights.pacing,
		bodyweightPacing: insights.bodyweightPacing,
		selectedYear,
		availableYears,
		groupName: insights.groupName,
		cohortLabel: insights.cohortLabel,
		hasBodyweightComparison: insights.hasBodyweightComparison,
		meterComparisons: insights.meterComparisons,
		repComparisons: insights.repComparisons,
		meterMonthly: insights.meterMonthly,
		meterWeekly: insights.meterWeekly,
		repMonthly: insights.repMonthly,
		repWeekly: insights.repWeekly,
		neededLabel: insights.neededLabel,
		paceLabel: insights.paceLabel
	};
};
