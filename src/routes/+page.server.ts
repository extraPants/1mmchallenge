import type { PageServerLoad } from './$types';
import { getUserId } from '$lib/auth';
import { getEasternDate } from '$lib/timezone';
import { meterPacing, computePacing } from '$lib/pacing';
import {
	BODYWEIGHT_ACTIVITIES,
	activityLabel,
	isBodyweightActivity,
	type BodyweightActivity
} from '$lib/bodyweight';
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

	const viewParam = event.url.searchParams.get('view') ?? 'meters';
	const view: 'meters' | BodyweightActivity = isBodyweightActivity(viewParam) ? viewParam : 'meters';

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

	const leaderboard =
		view === 'meters'
			? (() => {
					const entriesByUser = getMeterEntriesForUsersYear(userIds, currentYear);
					return users
						.map((user) => {
							const pacing = meterPacing(entriesByUser.get(user.id) ?? [], currentYear, today);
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
								completedOn: pacing.completedOn,
								estimatedCompletion: pacing.windows.year.estimatedCompletion,
								completionDisplay: pacing.windows.year.display,
								dailyAverage: pacing.windows.year.dailyPace,
								estimates: {
									year: pacing.windows.year.estimatedCompletion,
									month: pacing.windows.month.estimatedCompletion,
									week: pacing.windows.week.estimatedCompletion
								},
								paces: {
									year: pacing.windows.year.dailyPace,
									month: pacing.windows.month.dailyPace,
									week: pacing.windows.week.dailyPace
								},
								tier: null as string | null
							};
						})
						.sort((a, b) => b.total - a.total);
				})()
			: (() => {
					const goalsByUser = getBodyweightGoalsForUsers(userIds, currentYear);
					const entriesByUser = getBodyweightAmountEntriesForUsers(userIds, currentYear, view);
					return users
						.filter((user) => (goalsByUser.get(user.id) ?? []).some((goal) => goal.activity === view))
						.map((user) => {
							const goal = (goalsByUser.get(user.id) ?? []).find((item) => item.activity === view)!;
							const pacing = computePacing({
								entries: entriesByUser.get(user.id) ?? [],
								target: goal.annual_target,
								year: currentYear,
								today,
								unit: 'reps'
							});
							return {
								id: user.id,
								name: user.name,
								sport: user.sport,
								total: pacing.total,
								totalLabel: `${pacing.total.toLocaleString()} reps`,
								percentage: pacing.percentage,
								barPercent: pacing.barPercent,
								aheadBehindLabel: pacing.aheadBehindLabel,
								aheadBehind: pacing.aheadBehind,
								completedOn: pacing.completedOn,
								estimatedCompletion: pacing.windows.year.estimatedCompletion,
								completionDisplay: pacing.windows.year.display,
								dailyAverage: pacing.windows.year.dailyPace,
								estimates: {
									year: pacing.windows.year.estimatedCompletion,
									month: pacing.windows.month.estimatedCompletion,
									week: pacing.windows.week.estimatedCompletion
								},
								paces: {
									year: pacing.windows.year.dailyPace,
									month: pacing.windows.month.dailyPace,
									week: pacing.windows.week.dailyPace
								},
								tier: goal.tier,
								target: goal.annual_target
							};
						})
						.sort((a, b) => b.total - a.total);
				})();

	return {
		userId,
		leaderboard,
		view,
		board: effectiveBoard,
		currentYear,
		groupName: getGroupName(viewer?.group_id ?? null),
		awaitingGroup: Boolean(viewer && viewer.group_id == null),
		canViewGroup: viewer?.group_id != null,
		activityTabs: [
			{ id: 'meters', label: '1M Meters' },
			...BODYWEIGHT_ACTIVITIES.map((id) => ({ id, label: activityLabel(id) }))
		]
	};
};
