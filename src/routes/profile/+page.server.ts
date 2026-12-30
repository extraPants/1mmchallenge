import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getUser } from '$lib/auth';
import { getEasternDate } from '$lib/timezone';
import { getBodyweightGoals, getBundleCommitment } from '$lib/queries';
import { getGroupName, getViewer } from '$lib/access';

export const load: PageServerLoad = async (event) => {
	const user = await getUser(event);

	if (!user) {
		throw redirect(302, '/login');
	}

	const year = Number(getEasternDate().slice(0, 4));
	const viewer = getViewer(user.id);

	return {
		user: {
			name: user.name,
			email: user.email,
			sport: user.sport
		},
		year,
		goals: getBodyweightGoals(user.id, year),
		bundleCommitment: getBundleCommitment(user.id, year),
		groupName: getGroupName(viewer?.group_id ?? null),
		showOnPublicLeaderboard: user.showOnPublicLeaderboard
	};
};
