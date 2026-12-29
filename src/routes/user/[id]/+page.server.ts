import type { PageServerLoad } from './$types';
import db from '$lib/db';
import { getEasternDate } from '$lib/timezone';
import { getUserId } from '$lib/auth';
import { canViewUser, getGroupName, getViewer, listLeaderboardUsers, type VisibleUser } from '$lib/access';
import { computePacing, formatNeededPerDay, formatPaceRate, meterPacing } from '$lib/pacing';
import { compareBest, memberBests, monthlyTotals, weeklyTotals } from '$lib/bests';
import { activityLabel } from '$lib/bodyweight';
import {
	availableYearsForUser,
	getAggregateBodyweightEntriesForUsers,
	getBodyweightAmountEntries,
	getBodyweightEntries,
	getBodyweightGoals,
	getMeterEntriesForUsersYear,
	getMeterEntriesForYear
} from '$lib/queries';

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

	const ordered = getMeterEntriesForYear(userId, selectedYear);
	const pacing = meterPacing(ordered, selectedYear, today);
	const goals = getBodyweightGoals(userId, selectedYear);
	const bodyweightEntries = getBodyweightEntries(userId, { year: selectedYear });
	const bodyweightPacing = goals
		.map((goal) => {
			const activityEntries = getBodyweightAmountEntries(userId, selectedYear, goal.activity);
			if (activityEntries.length === 0) return null;
			const activityPacing = computePacing({
				entries: activityEntries,
				target: goal.annual_target,
				year: selectedYear,
				today,
				unit: 'reps'
			});
			return {
				activity: goal.activity,
				label: activityLabel(goal.activity),
				tier: goal.tier,
				total: activityPacing.total,
				barPercent: activityPacing.barPercent,
				completedOn: activityPacing.completedOn,
				paceLabel: formatPaceRate(activityPacing.dailyAverage, 'reps'),
				dailyAvgShort: activityPacing.dailyAverage
					? `${Math.round(activityPacing.dailyAverage).toLocaleString()}/day`
					: '—',
				neededShort:
					activityPacing.neededPerDay && activityPacing.neededPerDay > 0
						? `${Math.round(activityPacing.neededPerDay).toLocaleString()}/day`
						: 'Done',
				estimate: activityPacing.windows.year.estimatedCompletion,
				pacing: activityPacing
			};
		})
		.filter((item): item is NonNullable<typeof item> => item != null);

	const groupName = getGroupName(user.group_id);
	const cohort =
		user.group_id != null
			? listLeaderboardUsers({ board: 'group', groupId: user.group_id })
			: listLeaderboardUsers({ board: 'public', groupId: null });
	if (!cohort.some((member) => member.id === user.id)) {
		cohort.push(user);
	}
	const cohortIds = cohort.map((member) => member.id);
	const meterByUser = getMeterEntriesForUsersYear(cohortIds, selectedYear);
	const repsByUser = getAggregateBodyweightEntriesForUsers(cohortIds, selectedYear);

	const meterMembers = cohort.map((member) =>
		memberBests(
			member.id,
			member.name,
			(meterByUser.get(member.id) ?? []).map((entry) => ({ entry_date: entry.entry_date, amount: entry.meters }))
		)
	);
	const repMembers = cohort.map((member) =>
		memberBests(member.id, member.name, repsByUser.get(member.id) ?? [])
	);

	const athleteMeters = (meterByUser.get(user.id) ?? []).map((entry) => ({
		entry_date: entry.entry_date,
		amount: entry.meters
	}));
	const athleteReps = repsByUser.get(user.id) ?? [];
	const hasBodyweightComparison =
		athleteReps.length > 0 || [...repsByUser.values()].some((list) => list.length > 0);

	return {
		user: {
			id: user.id,
			name: user.name,
			sport: user.sport,
			groupName
		},
		entries,
		bodyweightEntries,
		pacing,
		bodyweightPacing,
		selectedYear,
		availableYears,
		groupName,
		cohortLabel: groupName ?? 'Public',
		hasBodyweightComparison,
		meterComparisons: {
			day: compareBest(user.id, meterMembers, 'day'),
			week: compareBest(user.id, meterMembers, 'week'),
			month: compareBest(user.id, meterMembers, 'month')
		},
		repComparisons: {
			day: compareBest(user.id, repMembers, 'day'),
			week: compareBest(user.id, repMembers, 'week'),
			month: compareBest(user.id, repMembers, 'month')
		},
		meterMonthly: monthlyTotals(athleteMeters, selectedYear),
		meterWeekly: weeklyTotals(athleteMeters, selectedYear),
		repMonthly: monthlyTotals(athleteReps, selectedYear),
		repWeekly: weeklyTotals(athleteReps, selectedYear),
		neededLabel: formatNeededPerDay(pacing.neededPerDay, 'm'),
		paceLabel: formatPaceRate(pacing.dailyAverage, 'm')
	};
};
