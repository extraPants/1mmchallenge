import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import db from '$lib/db';
import { getUserId } from '$lib/auth';
import { getEasternDate } from '$lib/timezone';
import {
	BUNDLE_ACTIVITIES,
	BUNDLE_RECOMMENDED_TARGETS,
	annualTargetForTier,
	isBodyweightActivity,
	isBodyweightTier,
	isBundleTarget,
	type BodyweightActivity,
	type BodyweightTier,
	type BundleTargets
} from '$lib/bodyweight';
import { getBodyweightGoals, getBundleCommitment } from '$lib/queries';

type GoalInput = {
	activity: BodyweightActivity;
	tier: BodyweightTier;
	annual_target: number;
};

function changedActivities(
	previous: Array<{ activity: BodyweightActivity; tier: BodyweightTier; annual_target: number }>,
	next: GoalInput[]
): BodyweightActivity[] {
	const nextByActivity = new Map(next.map((goal) => [goal.activity, goal]));
	const changed: BodyweightActivity[] = [];
	for (const goal of previous) {
		const updated = nextByActivity.get(goal.activity);
		if (!updated || updated.tier !== goal.tier || updated.annual_target !== goal.annual_target) {
			changed.push(goal.activity);
		}
	}
	return changed;
}

function readBundleTargets(raw: unknown): BundleTargets | null {
	if (!raw || typeof raw !== 'object') return null;
	const value = raw as Record<string, unknown>;
	const targets = {
		pullups: Math.round(Number(value.pullups)),
		pushups: Math.round(Number(value.pushups)),
		squats: Math.round(Number(value.squats))
	};
	if (!isBundleTarget(targets.pullups) || !isBundleTarget(targets.pushups) || !isBundleTarget(targets.squats)) {
		return null;
	}
	return targets;
}

function bundleChanged(
	previous: ReturnType<typeof getBundleCommitment>,
	nextOptedIn: boolean,
	nextTargets: BundleTargets | null
): boolean {
	if (Boolean(previous) !== nextOptedIn) return true;
	if (!previous || !nextTargets) return false;
	return (
		previous.pullups_target !== nextTargets.pullups ||
		previous.pushups_target !== nextTargets.pushups ||
		previous.squats_target !== nextTargets.squats
	);
}

export const POST: RequestHandler = async (event) => {
	const userId = await getUserId(event);
	if (!userId) {
		return json({ error: 'Not authenticated' }, { status: 401 });
	}

	try {
		const body = await event.request.json();
		const year = Number(body.year) || Number(getEasternDate().slice(0, 4));
		const goals = Array.isArray(body.goals) ? body.goals : [];
		const confirmChanges = body.confirmChanges === true;
		const bundleOptedIn = body.bundleOptedIn === true;
		const bundleTargets = bundleOptedIn
			? readBundleTargets(body.bundleTargets) ?? BUNDLE_RECOMMENDED_TARGETS
			: null;

		if (!Number.isInteger(year) || year < 2000 || year > 2100) {
			return json({ error: 'Invalid year' }, { status: 400 });
		}
		if (bundleOptedIn && !bundleTargets) {
			return json({ error: 'Bundle targets must be at least 1' }, { status: 400 });
		}

		const normalized: GoalInput[] = [];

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

		if (bundleOptedIn && bundleTargets) {
			for (const activity of BUNDLE_ACTIVITIES) {
				const existing = normalized.find((goal) => goal.activity === activity);
				if (existing) {
					existing.tier = 'custom';
					existing.annual_target = bundleTargets[activity];
				} else {
					normalized.push({
						activity,
						tier: 'custom',
						annual_target: bundleTargets[activity]
					});
				}
			}
		}

		const previous = getBodyweightGoals(userId, year);
		for (const goal of normalized) {
			if (goal.tier === 'custom') continue;
			const existing = previous.find((item) => item.activity === goal.activity);
			if (existing && existing.tier === goal.tier) {
				goal.annual_target = existing.annual_target;
			}
		}

		const previousBundle = getBundleCommitment(userId, year);
		const resetActivities = changedActivities(previous, normalized);
		const bundleCommitmentChanged = bundleChanged(previousBundle, bundleOptedIn, bundleTargets);
		if ((resetActivities.length > 0 || (previousBundle && bundleCommitmentChanged)) && !confirmChanges) {
			return json(
				{
					error: 'Confirm this bodyweight change to continue.',
					needsConfirmation: true,
					resetActivities,
					bundleChanged: bundleCommitmentChanged
				},
				{ status: 409 }
			);
		}

		db.exec('BEGIN TRANSACTION');
		try {
			if (resetActivities.length > 0) {
				const deleteEntries = db.prepare(
					`DELETE FROM bodyweight_entries
					 WHERE user_id = ? AND activity = ? AND strftime('%Y', entry_date) = ?`
				);
				for (const activity of resetActivities) {
					deleteEntries.run(userId, activity, String(year));
				}
			}

			db.prepare('DELETE FROM bodyweight_goals WHERE user_id = ? AND year = ?').run(userId, year);
			const insert = db.prepare(
				`INSERT INTO bodyweight_goals (user_id, year, activity, tier, annual_target)
				 VALUES (?, ?, ?, ?, ?)`
			);
			for (const goal of normalized) {
				insert.run(userId, year, goal.activity, goal.tier, goal.annual_target);
			}

			db.prepare('DELETE FROM bodyweight_bundle_commitments WHERE user_id = ? AND year = ?').run(userId, year);
			if (bundleOptedIn && bundleTargets) {
				db.prepare(
					`INSERT INTO bodyweight_bundle_commitments
						(user_id, year, pullups_target, pushups_target, squats_target)
					 VALUES (?, ?, ?, ?, ?)`
				).run(userId, year, bundleTargets.pullups, bundleTargets.pushups, bundleTargets.squats);
			}
			db.exec('COMMIT');
		} catch (error) {
			db.exec('ROLLBACK');
			throw error;
		}

		return json({ success: true, resetActivities });
	} catch (error) {
		console.error('Error saving bodyweight goals:', error);
		return json({ error: 'Failed to save bodyweight goals' }, { status: 500 });
	}
};
