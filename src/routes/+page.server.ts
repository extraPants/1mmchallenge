import type { PageServerLoad } from './$types';
import { getUserId } from '$lib/auth';
import { getEasternDate } from '$lib/timezone';
import { meterPacing, computePacing, formatNeededPerDay, formatPaceRate } from '$lib/pacing';
import { BODYWEIGHT_ACTIVITIES, activityLabel } from '$lib/bodyweight';
import { getViewer, getGroupName, listLeaderboardUsers } from '$lib/access';
import {
	getBodyweightAmountEntriesForUsers,
	getBodyweightGoalsForUsers,
	getMeterEntriesForUsersYear
} from '$lib/queries';

export const load: PageServerLoad = async (event) => {
	const userId = await getUserId(event);
	const viewer = getViewer(userId);
	const today = getEasternDate();
	const currentYear = Number(today.slice(0, 4));

	const requestedBoard = event.url.searchParams.get('board');
	const defaultBoard = viewer?.group_id != null ? 'group' : 'public';
	const board: 'public' | 'group' =
		requestedBoard === 'public' || requestedBoard === 'group' ? requestedBoard : defaultBoard;
	const effectiveBoard = board === 'group' && viewer?.group_id != null ? 'group' : 'public';

	const users = listLeaderboardUsers({
		board: effectiveBoard,
		groupId: viewer?.group_id ?? null
	});
	const userIds = users.map((user) => user.id);
	const entriesByUser = getMeterEntriesForUsersYear(userIds, currentYear);
	const goalsByUser = getBodyweightGoalsForUsers(userIds, currentYear);
	const bodyweightEntriesByActivity = Object.fromEntries(
		BODYWEIGHT_ACTIVITIES.map((activity) => [
			activity,
			getBodyweightAmountEntriesForUsers(userIds, currentYear, activity)
		])
	) as Record<(typeof BODYWEIGHT_ACTIVITIES)[number], ReturnType<typeof getBodyweightAmountEntriesForUsers>>;

	const leaderboard = users
		.map((user) => {
			const pacing = meterPacing(entriesByUser.get(user.id) ?? [], currentYear, today);
			const goals = goalsByUser.get(user.id) ?? [];
			const bodyweight = goals
				.map((goal) => {
					const entries = bodyweightEntriesByActivity[goal.activity].get(user.id) ?? [];
					if (entries.length === 0) return null;
					const activityPacing = computePacing({
						entries,
						target: goal.annual_target,
						year: currentYear,
						today,
						unit: 'reps'
					});
					return {
						activity: goal.activity,
						label: activityLabel(goal.activity),
						tier: goal.tier,
						total: activityPacing.total,
						target: activityPacing.target,
						totalLabel: `${activityPacing.total.toLocaleString()} reps`,
						percentage: activityPacing.percentage,
						barPercent: activityPacing.barPercent,
						aheadBehindLabel: activityPacing.aheadBehindLabel,
						aheadBehind: activityPacing.aheadBehind,
						remainingLabel: activityPacing.remainingLabel,
						completedOn: activityPacing.completedOn,
						paceLabel: formatPaceRate(activityPacing.dailyAverage, 'reps'),
						dailyAvgShort: activityPacing.dailyAverage
							? `${Math.round(activityPacing.dailyAverage).toLocaleString()}/day`
							: '—',
						neededLabel: formatNeededPerDay(activityPacing.neededPerDay, 'reps'),
						neededShort:
							activityPacing.neededPerDay && activityPacing.neededPerDay > 0
								? `${Math.round(activityPacing.neededPerDay).toLocaleString()}/day`
								: 'Done',
						estimates: {
							year: activityPacing.windows.year.estimatedCompletion,
							month: activityPacing.windows.month.estimatedCompletion,
							week: activityPacing.windows.week.estimatedCompletion
						}
					};
				})
				.filter((item): item is NonNullable<typeof item> => item != null);

			return {
				id: user.id,
				name: user.name,
				sport: user.sport,
				total: pacing.total,
				totalLabel: `${pacing.total.toLocaleString()}m`,
				percentage: pacing.percentage,
				barPercent: pacing.barPercent,
				aheadBehindLabel: pacing.aheadBehindLabel,
				aheadBehind: pacing.aheadBehind,
				remainingLabel: pacing.remainingLabel,
				completedOn: pacing.completedOn,
				paceLabel: formatPaceRate(pacing.dailyAverage, 'm'),
				neededLabel: formatNeededPerDay(pacing.neededPerDay, 'm'),
				estimates: {
					year: pacing.windows.year.estimatedCompletion,
					month: pacing.windows.month.estimatedCompletion,
					week: pacing.windows.week.estimatedCompletion
				},
				bodyweight
			};
		})
		.sort((a, b) => b.total - a.total);

	return {
		userId,
		leaderboard,
		board: effectiveBoard,
		currentYear,
		groupName: getGroupName(viewer?.group_id ?? null),
		awaitingGroup: Boolean(viewer && viewer.group_id == null),
		canViewGroup: viewer?.group_id != null
	};
};
