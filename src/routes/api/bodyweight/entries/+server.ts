import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import db from '$lib/db';
import { getUserId } from '$lib/auth';
import { combineEasternDateTime } from '$lib/timezone';
import { isBodyweightActivity } from '$lib/bodyweight';
import { isOptedIn } from '$lib/queries';

export const POST: RequestHandler = async (event) => {
	const userId = await getUserId(event);
	if (!userId) {
		return json({ error: 'Not authenticated' }, { status: 401 });
	}

	try {
		const { activity, reps: repsValue, date, time } = await event.request.json();
		const reps = Math.round(Number(repsValue));

		if (typeof activity !== 'string' || !isBodyweightActivity(activity)) {
			return json({ error: 'Invalid activity' }, { status: 400 });
		}
		if (!reps || reps <= 0) {
			return json({ error: 'Please enter a valid number of reps (minimum 1)' }, { status: 400 });
		}
		if (!date || typeof date !== 'string') {
			return json({ error: 'Please select a date' }, { status: 400 });
		}

		const year = Number(date.slice(0, 4));
		if (!isOptedIn(userId, year, activity)) {
			return json({ error: 'Opt in to this activity before logging reps' }, { status: 400 });
		}

		const entryTime = typeof time === 'string' && time ? time : '12:00';
		const entryTimestamp = combineEasternDateTime(date, entryTime);
		db.prepare(
			`INSERT INTO bodyweight_entries (user_id, activity, reps, entry_date, entry_time, entry_timestamp)
			 VALUES (?, ?, ?, ?, ?, ?)`
		).run(userId, activity, reps, date, entryTime, entryTimestamp);

		return json({ success: true });
	} catch (error) {
		console.error('Error saving bodyweight entry:', error);
		return json({ error: 'Failed to save entry' }, { status: 500 });
	}
};
