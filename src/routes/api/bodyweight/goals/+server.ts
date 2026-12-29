import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import db from '$lib/db';
import { getUserId } from '$lib/auth';
import { getEasternDate } from '$lib/timezone';
import {
	annualTargetForTier,
	isBodyweightActivity,
	isBodyweightTier,
	type BodyweightActivity,
	type BodyweightTier
} from '$lib/bodyweight';

export const POST: RequestHandler = async (event) => {
	const userId = await getUserId(event);
	if (!userId) {
		return json({ error: 'Not authenticated' }, { status: 401 });
	}

	try {
		const body = await event.request.json();
		const year = Number(body.year) || Number(getEasternDate().slice(0, 4));
		const goals = Array.isArray(body.goals) ? body.goals : [];

		if (!Number.isInteger(year) || year < 2000 || year > 2100) {
			return json({ error: 'Invalid year' }, { status: 400 });
		}

		const normalized: Array<{
			activity: BodyweightActivity;
			tier: BodyweightTier;
			annual_target: number;
		}> = [];

		for (const goal of goals) {
			if (!goal || typeof goal.activity !== 'string' || !isBodyweightActivity(goal.activity)) {
				return json({ error: 'Invalid activity' }, { status: 400 });
			}
			if (!goal.optedIn) continue;
			if (typeof goal.tier !== 'string' || !isBodyweightTier(goal.tier)) {
				return json({ error: 'Invalid tier' }, { status: 400 });
			}

			let annualTarget: number;
			if (goal.tier === 'custom') {
				annualTarget = Math.round(Number(goal.annualTarget));
				if (!Number.isFinite(annualTarget) || annualTarget < 1) {
					return json({ error: 'Custom annual target must be at least 1' }, { status: 400 });
				}
			} else {
				annualTarget = annualTargetForTier(goal.activity, goal.tier, year);
			}

			normalized.push({
				activity: goal.activity,
				tier: goal.tier,
				annual_target: annualTarget
			});
		}

		db.exec('BEGIN TRANSACTION');
		try {
			db.prepare('DELETE FROM bodyweight_goals WHERE user_id = ? AND year = ?').run(userId, year);
			const insert = db.prepare(
				`INSERT INTO bodyweight_goals (user_id, year, activity, tier, annual_target)
				 VALUES (?, ?, ?, ?, ?)`
			);
			for (const goal of normalized) {
				insert.run(userId, year, goal.activity, goal.tier, goal.annual_target);
			}
			db.exec('COMMIT');
		} catch (error) {
			db.exec('ROLLBACK');
			throw error;
		}

		return json({ success: true });
	} catch (error) {
		console.error('Error saving bodyweight goals:', error);
		return json({ error: 'Failed to save bodyweight goals' }, { status: 500 });
	}
};
