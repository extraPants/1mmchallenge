import { redirect } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import db from '$lib/db';
import { getUserId } from '$lib/auth';
import { combineEasternDateTime, getEasternDate } from '$lib/timezone';
import { loadAthleteInsights } from '$lib/dashboard';
import { getBodyweightEntries, getBodyweightGoals } from '$lib/queries';
import { getViewer } from '$lib/access';

export const load: PageServerLoad = async (event) => {
	const userId = await getUserId(event);

	if (!userId) {
		throw redirect(302, '/login');
	}

	const user = db.prepare('SELECT id, name, email, sport, group_id FROM users WHERE id = ?').get(userId) as
		| {
				id: string;
				name: string;
				email: string;
				sport: string;
				group_id: number | null;
		  }
		| undefined;

	if (!user) {
		throw redirect(302, '/signup');
	}

	const today = getEasternDate();
	const currentYear = Number(today.slice(0, 4));
	const currentYearEntries = db
		.prepare("SELECT COUNT(*) as count FROM progress_entries WHERE user_id = ? AND strftime('%Y', entry_date) = ?")
		.get(userId, String(currentYear)) as { count: number };

	const isFirstEntryOfYear = currentYearEntries.count === 0;

	const entries = db
		.prepare(
			"SELECT * FROM progress_entries WHERE user_id = ? AND strftime('%Y', entry_date) = ? ORDER BY entry_timestamp DESC, created_at DESC"
		)
		.all(userId, String(currentYear)) as Array<{
		id: number;
		user_id: string;
		meters: number;
		entry_date: string;
		entry_time: string | null;
		entry_timestamp: string | null;
		created_at: string;
	}>;

	const insights = loadAthleteInsights(user, currentYear, today);
	const goals = getBodyweightGoals(userId, currentYear);
	const bodyweightEntries = getBodyweightEntries(userId, { year: currentYear });
	const viewer = getViewer(userId);

	return {
		user,
		entries,
		totalMeters: insights.pacing.total,
		percentage: insights.pacing.percentage,
		barPercent: insights.pacing.barPercent,
		currentYear,
		pacing: insights.pacing,
		isFirstEntryOfYear,
		goals,
		bodyweightEntries,
		bodyweightPacing: insights.bodyweightPacing,
		awaitingGroup: Boolean(viewer && viewer.group_id == null),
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

export const actions: Actions = {
	default: async (event) => {
		const userId = await getUserId(event);

		if (!userId) {
			return { error: 'Not authenticated' };
		}

		const formData = await event.request.formData();
		const metersValue = formData.get('meters')?.toString() || '0';
		const meters = Math.round(parseFloat(metersValue));
		const entryDate = formData.get('date')?.toString();
		const entryTime = formData.get('time')?.toString() || '12:00';
		const newSport = formData.get('sport')?.toString();

		if (!meters || meters <= 0) {
			return { error: 'Please enter a valid number of meters (minimum 1)' };
		}

		if (!entryDate) {
			return { error: 'Please select a date' };
		}

		try {
			const entryYear = Number(entryDate.slice(0, 4));
			const currentYearEntries = db
				.prepare("SELECT COUNT(*) as count FROM progress_entries WHERE user_id = ? AND strftime('%Y', entry_date) = ?")
				.get(userId, String(entryYear)) as { count: number };

			const isFirstEntryOfYear = currentYearEntries.count === 0;

			if (isFirstEntryOfYear && newSport) {
				db.prepare('UPDATE users SET sport = ? WHERE id = ?').run(newSport, userId);
			}

			const entryTimestamp = combineEasternDateTime(entryDate, entryTime);

			db.prepare(
				'INSERT INTO progress_entries (user_id, meters, entry_date, entry_time, entry_timestamp) VALUES (?, ?, ?, ?, ?)'
			).run(userId, meters, entryDate, entryTime, entryTimestamp);

			return { success: true };
		} catch (error) {
			console.error('Error saving progress:', error);
			return { error: 'Failed to save progress' };
		}
	}
};
