import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import db from '$lib/db';
import { getUserId } from '$lib/auth';
import { combineEasternDateTime } from '$lib/timezone';

const SPORTS = new Set([
	'Cycling',
	'Rowing',
	'Rucking',
	'Running',
	'Run_Walk_int',
	'Skiing',
	'Swimming',
	'Other'
]);

export const POST: RequestHandler = async (event) => {
	const userId = await getUserId(event);
	if (!userId) {
		return json({ error: 'Not authenticated' }, { status: 401 });
	}

	try {
		const { meters: metersValue, date, time, sport } = await event.request.json();
		const meters = Math.round(parseFloat(metersValue));
		const entryDate = typeof date === 'string' ? date : '';
		const entryTime = typeof time === 'string' && time ? time : '12:00';

		if (!meters || meters <= 0) {
			return json({ error: 'Please enter a valid number of meters (minimum 1)' }, { status: 400 });
		}

		if (!entryDate) {
			return json({ error: 'Please select a date' }, { status: 400 });
		}

		const entryYear = Number(entryDate.slice(0, 4));
		const currentYearEntries = db
			.prepare("SELECT COUNT(*) as count FROM progress_entries WHERE user_id = ? AND strftime('%Y', entry_date) = ?")
			.get(userId, String(entryYear)) as { count: number };

		if (currentYearEntries.count === 0 && typeof sport === 'string' && SPORTS.has(sport)) {
			db.prepare('UPDATE users SET sport = ? WHERE id = ?').run(sport, userId);
		}

		const entryTimestamp = combineEasternDateTime(entryDate, entryTime);
		db.prepare(
			'INSERT INTO progress_entries (user_id, meters, entry_date, entry_time, entry_timestamp) VALUES (?, ?, ?, ?, ?)'
		).run(userId, meters, entryDate, entryTime, entryTimestamp);

		return json({ success: true });
	} catch (error) {
		console.error('Error saving progress:', error);
		return json({ error: 'Failed to save progress' }, { status: 500 });
	}
};
