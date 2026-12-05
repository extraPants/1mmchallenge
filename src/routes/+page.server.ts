import type { PageServerLoad } from './$types';
import { getUserId } from '$lib/auth';
import db from '$lib/db';
import { getEasternDate } from '$lib/timezone';
import { GOAL_METERS, estimateCompletion, goalReachedOn, yearPace } from '$lib/goal';

export const load: PageServerLoad = async (event) => {
	const userId = await getUserId(event);
	
	const users = db.prepare('SELECT * FROM users ORDER BY name').all() as Array<{
		id: string;
		name: string;
		email: string;
		sport: string;
		created_at: string;
	}>;

	const currentYear = new Date().getFullYear();
	const today = getEasternDate();
	const yearEntries = db
		.prepare(
			`SELECT user_id, entry_date, meters FROM progress_entries
			 WHERE strftime('%Y', entry_date) = ?
			 ORDER BY entry_date ASC, entry_timestamp ASC, id ASC`
		)
		.all(String(currentYear)) as Array<{ user_id: string; entry_date: string; meters: number }>;

	const entriesByUser = new Map<string, Array<{ entry_date: string; meters: number }>>();
	for (const entry of yearEntries) {
		const list = entriesByUser.get(entry.user_id) ?? [];
		list.push({ entry_date: entry.entry_date, meters: entry.meters });
		entriesByUser.set(entry.user_id, list);
	}
	
	const leaderboard = users.map((user) => {
		const entries = entriesByUser.get(user.id) ?? [];
		const totalMeters = entries.reduce((sum, entry) => sum + entry.meters, 0);
		const percentage = (totalMeters / GOAL_METERS) * 100;
		const finishedOn = goalReachedOn(entries);
		const dailyAverage =
			entries.length > 0 ? yearPace(totalMeters, entries[0].entry_date, entries[entries.length - 1].entry_date) : 0;

		return {
			...user,
			totalMeters,
			percentage,
			barPercent: Math.min(100, percentage),
			dailyAverage: Math.round(dailyAverage),
			finishedOn,
			estimatedCompletion: finishedOn ? null : estimateCompletion(totalMeters, dailyAverage, today)
		};
	});

	// Sort by total meters descending
	leaderboard.sort((a, b) => b.totalMeters - a.totalMeters);

	return {
		userId,
		leaderboard
	};
};

