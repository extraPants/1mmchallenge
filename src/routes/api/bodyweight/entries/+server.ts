import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import db from '$lib/db';
import { getUserId } from '$lib/auth';
import { combineEasternDateTime } from '$lib/timezone';
import { isBodyweightActivity, isBundleSetCount } from '$lib/bodyweight';
import { insertBundleEntries } from '$lib/bundle-store';
import { isOptedIn } from '$lib/queries';

export const POST: RequestHandler = async (event) => {
	const userId = await getUserId(event);
	if (!userId) {
		return json({ error: 'Not authenticated' }, { status: 401 });
	}

	try {
		const body = await event.request.json();
		const date = body?.date;
		const time = body?.time;

		if (!date || typeof date !== 'string') {
			return json({ error: 'Please select a date' }, { status: 400 });
		}

		const entryTime = typeof time === 'string' && time ? time : '12:00';
		const entryTimestamp = combineEasternDateTime(date, entryTime);

		if (body?.bundleSets != null) {
			const sets = Math.round(Number(body.bundleSets));
			if (!isBundleSetCount(sets)) {
				return json({ error: 'Please enter a valid number of sets (1-999)' }, { status: 400 });
			}
			try {
				insertBundleEntries(db, {
					userId,
					sets,
					date,
					time: entryTime,
					timestamp: entryTimestamp
				});
			} catch (error) {
				const message = error instanceof Error ? error.message : 'Failed to save bundle';
				return json({ error: message }, { status: 400 });
			}
			return json({ success: true });
		}

		const activity = body?.activity;
		const reps = Math.round(Number(body?.reps));

		if (typeof activity !== 'string' || !isBodyweightActivity(activity)) {
			return json({ error: 'Invalid activity' }, { status: 400 });
		}
		if (!reps || reps <= 0) {
			return json({ error: 'Please enter a valid number of reps (minimum 1)' }, { status: 400 });
		}

		const year = Number(date.slice(0, 4));
		if (!isOptedIn(userId, year, activity)) {
			return json({ error: 'Opt in to this activity before logging reps' }, { status: 400 });
		}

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
