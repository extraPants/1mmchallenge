import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import db from '$lib/db';
import { getUserId } from '$lib/auth';
import { combineEasternDateTime } from '$lib/timezone';
import { isBodyweightActivity, isBundleSetCount } from '$lib/bodyweight';
import { deleteBodyweightEntry, unlinkBundle, updateBundleEntries } from '$lib/bundle-store';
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
		.prepare('SELECT user_id, activity, bundle_id FROM bodyweight_entries WHERE id = ?')
		.get(entryId) as { user_id: string; activity: string; bundle_id: string | null } | undefined;

	if (!entry) {
		return json({ error: 'Entry not found' }, { status: 404 });
	}
	if (entry.user_id !== userId) {
		return json({ error: 'Unauthorized' }, { status: 403 });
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
			if (!entry.bundle_id) {
				return json({ error: 'This entry is not a 5/10/15 bundle' }, { status: 400 });
			}
			const sets = Math.round(Number(body.bundleSets));
			if (!isBundleSetCount(sets)) {
				return json({ error: 'Please enter a valid number of sets (1-999)' }, { status: 400 });
			}
			try {
				const updated = updateBundleEntries(db, userId, entry.bundle_id, {
					sets,
					date,
					time: entryTime,
					timestamp: entryTimestamp
				});
				if (!updated) {
					return json({ error: 'Entry not found' }, { status: 404 });
				}
			} catch (error) {
				const message = error instanceof Error ? error.message : 'Failed to update bundle';
				return json({ error: message }, { status: 400 });
			}
			return json({ success: true });
		}

		const reps = Math.round(Number(body?.reps));
		const nextActivity = typeof body?.activity === 'string' ? body.activity : entry.activity;

		if (!isBodyweightActivity(nextActivity)) {
			return json({ error: 'Invalid activity' }, { status: 400 });
		}
		if (!reps || reps <= 0) {
			return json({ error: 'Please enter a valid number of reps (minimum 1)' }, { status: 400 });
		}

		const year = Number(date.slice(0, 4));
		if (!isOptedIn(userId, year, nextActivity)) {
			return json({ error: 'Opt in to this activity before logging reps' }, { status: 400 });
		}

		if (entry.bundle_id) {
			unlinkBundle(db, userId, entry.bundle_id);
		}

		db.prepare(
			`UPDATE bodyweight_entries
			 SET activity = ?, reps = ?, entry_date = ?, entry_time = ?, entry_timestamp = ?, bundle_id = NULL, bundle_sets = NULL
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

	const result = deleteBodyweightEntry(db, userId, entryId);
	if (!result.found) {
		return json({ error: 'Entry not found' }, { status: 404 });
	}
	if (result.unauthorized) {
		return json({ error: 'Unauthorized' }, { status: 403 });
	}

	return json({ success: true });
};
