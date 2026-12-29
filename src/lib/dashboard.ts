import { getGroupName, listLeaderboardUsers, type VisibleUser } from './access';
import { compareBest, memberBests, monthlyTotals, weeklyTotals, type BestComparison } from './bests';
import { activityLabel, type BodyweightActivity, type BodyweightTier } from './bodyweight';
import { computePacing, formatNeededPerDay, formatPaceRate, meterPacing, type PacingResult } from './pacing';
import {
	getAggregateBodyweightEntriesForUsers,
	getBodyweightAmountEntries,
	getBodyweightGoals,
	getMeterEntriesForUsersYear,
	getMeterEntriesForYear
} from './queries';

export type BodyweightStrip = {
	activity: BodyweightActivity;
	label: string;
	tier: BodyweightTier;
	total: number;
	target: number;
	percentage: number;
	barPercent: number;
	completedOn: string | null;
	paceLabel: string;
	dailyAvgShort: string;
	neededShort: string;
	estimate: string | null;
	pacing: PacingResult;
};

export type PeriodComparisons = {
	day: BestComparison;
	week: BestComparison;
	month: BestComparison;
};

export type AthleteInsights = {
	pacing: PacingResult;
	paceLabel: string;
	neededLabel: string;
	bodyweightPacing: BodyweightStrip[];
	groupName: string | null;
	cohortLabel: string;
	hasBodyweightComparison: boolean;
	meterComparisons: PeriodComparisons;
	repComparisons: PeriodComparisons;
	meterMonthly: Array<{ month: number; value: number }>;
	meterWeekly: Array<{ week: number; value: number }>;
	repMonthly: Array<{ month: number; value: number }>;
	repWeekly: Array<{ week: number; value: number }>;
};

export function buildBodyweightStrips(userId: string, year: number, today: string): BodyweightStrip[] {
	return getBodyweightGoals(userId, year)
		.map((goal) => {
			const activityEntries = getBodyweightAmountEntries(userId, year, goal.activity);
			if (activityEntries.length === 0) return null;
			const activityPacing = computePacing({
				entries: activityEntries,
				target: goal.annual_target,
				year,
				today,
				unit: 'reps'
			});
			return {
				activity: goal.activity,
				label: activityLabel(goal.activity),
				tier: goal.tier,
				total: activityPacing.total,
				target: activityPacing.target,
				percentage: activityPacing.percentage,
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
		.filter((item): item is BodyweightStrip => item != null);
}

export function loadAthleteInsights(
	user: Pick<VisibleUser, 'id' | 'name' | 'group_id'>,
	year: number,
	today: string
): AthleteInsights {
	const ordered = getMeterEntriesForYear(user.id, year);
	const pacing = meterPacing(ordered, year, today);
	const bodyweightPacing = buildBodyweightStrips(user.id, year, today);
	const groupName = getGroupName(user.group_id);
	const cohort =
		user.group_id != null
			? listLeaderboardUsers({ board: 'group', groupId: user.group_id })
			: listLeaderboardUsers({ board: 'public', groupId: null });
	if (!cohort.some((member) => member.id === user.id)) {
		cohort.push({
			id: user.id,
			name: user.name,
			sport: '',
			group_id: user.group_id,
			show_on_public_leaderboard: 0
		});
	}

	const cohortIds = cohort.map((member) => member.id);
	const meterByUser = getMeterEntriesForUsersYear(cohortIds, year);
	const repsByUser = getAggregateBodyweightEntriesForUsers(cohortIds, year);
	const meterMembers = cohort.map((member) =>
		memberBests(
			member.id,
			member.name,
			(meterByUser.get(member.id) ?? []).map((entry) => ({ entry_date: entry.entry_date, amount: entry.meters }))
		)
	);
	const repMembers = cohort.map((member) => memberBests(member.id, member.name, repsByUser.get(member.id) ?? []));
	const athleteMeters = (meterByUser.get(user.id) ?? []).map((entry) => ({
		entry_date: entry.entry_date,
		amount: entry.meters
	}));
	const athleteReps = repsByUser.get(user.id) ?? [];

	return {
		pacing,
		paceLabel: formatPaceRate(pacing.dailyAverage, 'm'),
		neededLabel: formatNeededPerDay(pacing.neededPerDay, 'm'),
		bodyweightPacing,
		groupName,
		cohortLabel: groupName ?? 'Public',
		hasBodyweightComparison: athleteReps.length > 0 || [...repsByUser.values()].some((list) => list.length > 0),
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
		meterMonthly: monthlyTotals(athleteMeters, year),
		meterWeekly: weeklyTotals(athleteMeters, year),
		repMonthly: monthlyTotals(athleteReps, year),
		repWeekly: weeklyTotals(athleteReps, year)
	};
}
