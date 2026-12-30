import db from './db';

export type Viewer = {
	id: string;
	is_admin: number;
	group_id: number | null;
};

export type VisibleUser = {
	id: string;
	name: string;
	sport: string;
	group_id: number | null;
	show_on_public_leaderboard: number;
};

export function getViewer(userId: string | null): Viewer | null {
	if (!userId) return null;
	return (
		(db.prepare('SELECT id, is_admin, group_id FROM users WHERE id = ?').get(userId) as Viewer | undefined) ??
		null
	);
}

export function canViewUser(viewer: Viewer | null, target: VisibleUser): boolean {
	if (target.show_on_public_leaderboard) return true;
	if (!viewer) return false;
	if (viewer.id === target.id) return true;
	if (viewer.is_admin) return true;
	if (viewer.group_id != null && viewer.group_id === target.group_id) return true;
	return false;
}

export function listLeaderboardUsers(options: {
	board: 'public' | 'group';
	groupId: number | null;
}): VisibleUser[] {
	if (options.board === 'group' && options.groupId != null) {
		return db
			.prepare(
				`SELECT id, name, sport, group_id, show_on_public_leaderboard
				 FROM users WHERE group_id = ? ORDER BY name`
			)
			.all(options.groupId) as VisibleUser[];
	}

	return db
		.prepare(
			`SELECT id, name, sport, group_id, show_on_public_leaderboard
			 FROM users WHERE show_on_public_leaderboard = 1 ORDER BY name`
		)
		.all() as VisibleUser[];
}

export function getGroupName(groupId: number | null): string | null {
	if (groupId == null) return null;
	const row = db.prepare('SELECT name FROM groups WHERE id = ?').get(groupId) as
		| { name: string }
		| undefined;
	return row?.name ?? null;
}
