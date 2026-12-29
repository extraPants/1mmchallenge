import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import db from '$lib/db';
import { getUserId } from '$lib/auth';
import { combineEasternDateTime } from '$lib/timezone';
import { isBodyweightActivity } from '$lib/bodyweight';
import { isOptedIn } from '$lib/queries';

export const PUT: RequestHandler = async (event) => {
	const userId = await getUserId(event);
	if (!userId) {
		return json({ error: 'Not authenticated' }, { status: 401 });
	}

	const entryId = parseInt(event.params.id || '0', 10);
	if (!entryId) {
		return json({ error: 'Invalid entry ID' }, { status: 400 });
	}

	const entry = db
		.prepare('SELECT user_id, activity FROM bodyweight_entries WHERE id = ?')
		.get(entryId) as { user_id: string; activity: string } | undefined;

	if (!entry) {
		return json({ error: 'Entry not found' }, { status: 404 });
	}
	if (entry.user_id !== userId) {
		return json({ error: 'Unauthorized' }, { status: 403 });
	}

	try {
		const { reps: repsValue, date, time, activity } = await event.request.json();
		const reps = Math.round(Number(repsValue));
		const nextActivity = typeof activity === 'string' ? activity : entry.activity;

		if (!isBodyweightActivity(nextActivity)) {
			return json({ error: 'Invalid activity' }, { status: 400 });
		}
		if (!reps || reps <= 0) {
			return json({ error: 'Please enter a valid number of reps (minimum 1)' }, { status: 400 });
		}
		if (!date || typeof date !== 'string') {
			return json({ error: 'Please select a date' }, { status: 400 });
		}

		const year = Number(date.slice(0, 4));
		if (!isOptedIn(userId, year, nextActivity)) {
			return json({ error: 'Opt in to this activity before logging reps' }, { status: 400 });
		}

		const entryTime = typeof time === 'string' && time ? time : '12:00';
		const entryTimestamp = combineEasternDateTime(date, entryTime);
		db.prepare(
			`UPDATE bodyweight_entries
			 SET activity = ?, reps = ?, entry_date = ?, entry_time = ?, entry_timestamp = ?
			 WHERE id = ?`
		).run(nextActivity, reps, date, entryTime, entryTimestamp, entryId);

		return json({ success: true });
	} catch (error) {
		console.error('Error updating bodyweight entry:', error);
		return json({ error: 'Failed to update entry' }, { status: 500 });
	}
};

export const DELETE: RequestHandler = async (event) => {
	const userId = await getUserId(event);
	if (!userId) {
		return json({ error: 'Not authenticated' }, { status: 401 });
	}

	const entryId = parseInt(event.params.id || '0', 10);
	if (!entryId) {
		return json({ error: 'Invalid entry ID' }, { status: 400 });
	}

	const entry = db
		.prepare('SELECT user_id FROM bodyweight_entries WHERE id = ?')
		.get(entryId) as { user_id: string } | undefined;

	if (!entry) {
		return json({ error: 'Entry not found' }, { status: 404 });
	}
	if (entry.user_id !== userId) {
		return json({ error: 'Unauthorized' }, { status: 403 });
	}

	db.prepare('DELETE FROM bodyweight_entries WHERE id = ?').run(entryId);
	return json({ success: true });
};
