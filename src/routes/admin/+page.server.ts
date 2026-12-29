import { error, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getUserId } from '$lib/auth';
import db from '$lib/db';
import { isAdminUser } from '$lib/admin';

function requireAdmin(userId: string | null): string {
	if (!userId) throw redirect(302, '/login');
	if (!isAdminUser(userId)) throw error(403, 'Admin access required');
	return userId;
}

export const load: PageServerLoad = async (event) => {
	const userId = requireAdmin(await getUserId(event));

	const groups = db.prepare('SELECT id, name FROM groups ORDER BY name').all() as Array<{
		id: number;
		name: string;
	}>;
	const users = db
		.prepare(
			`SELECT id, name, email, sport, is_admin, group_id, show_on_public_leaderboard, created_at
			 FROM users ORDER BY name`
		)
		.all() as Array<{
		id: string;
		name: string;
		email: string;
		sport: string;
		is_admin: number;
		group_id: number | null;
		show_on_public_leaderboard: number;
		created_at: string;
	}>;

	return { userId, groups, users };
};

export const actions: Actions = {
	createGroup: async (event) => {
		requireAdmin(await getUserId(event));
		const form = await event.request.formData();
		const name = form.get('name')?.toString().trim() ?? '';
		if (!name) return { error: 'Group name is required' };
		try {
			db.prepare('INSERT INTO groups (name) VALUES (?)').run(name);
			return { success: 'Group created' };
		} catch {
			return { error: 'Could not create group. The name may already exist.' };
		}
	},
	renameGroup: async (event) => {
		requireAdmin(await getUserId(event));
		const form = await event.request.formData();
		const id = Number(form.get('id'));
		const name = form.get('name')?.toString().trim() ?? '';
		if (!id || !name) return { error: 'Group name is required' };
		try {
			db.prepare('UPDATE groups SET name = ? WHERE id = ?').run(name, id);
			return { success: 'Group renamed' };
		} catch {
			return { error: 'Could not rename group. The name may already exist.' };
		}
	},
	deleteGroup: async (event) => {
		requireAdmin(await getUserId(event));
		const form = await event.request.formData();
		const id = Number(form.get('id'));
		if (!id) return { error: 'Invalid group' };
		db.exec('BEGIN TRANSACTION');
		try {
			db.prepare('UPDATE users SET group_id = NULL WHERE group_id = ?').run(id);
			db.prepare('DELETE FROM groups WHERE id = ?').run(id);
			db.exec('COMMIT');
			return { success: 'Group deleted' };
		} catch (err) {
			db.exec('ROLLBACK');
			console.error(err);
			return { error: 'Could not delete group' };
		}
	},
	assignUser: async (event) => {
		requireAdmin(await getUserId(event));
		const form = await event.request.formData();
		const targetId = form.get('userId')?.toString() ?? '';
		const groupRaw = form.get('groupId')?.toString() ?? '';
		if (!targetId) return { error: 'Invalid user' };
		const groupId = groupRaw ? Number(groupRaw) : null;
		if (groupId != null) {
			const group = db.prepare('SELECT id FROM groups WHERE id = ?').get(groupId);
			if (!group) return { error: 'Group not found' };
		}
		db.prepare('UPDATE users SET group_id = ? WHERE id = ?').run(groupId, targetId);
		return { success: 'User assignment updated' };
	},
	togglePublic: async (event) => {
		requireAdmin(await getUserId(event));
		const form = await event.request.formData();
		const targetId = form.get('userId')?.toString() ?? '';
		const visible = form.get('visible')?.toString() === '1' ? 1 : 0;
		if (!targetId) return { error: 'Invalid user' };
		db.prepare('UPDATE users SET show_on_public_leaderboard = ? WHERE id = ?').run(visible, targetId);
		return { success: 'Public visibility updated' };
	},
	setAdmin: async (event) => {
		const actorId = requireAdmin(await getUserId(event));
		const form = await event.request.formData();
		const targetId = form.get('userId')?.toString() ?? '';
		const makeAdmin = form.get('isAdmin')?.toString() === '1';
		if (!targetId) return { error: 'Invalid user' };

		if (!makeAdmin) {
			const adminCount = (
				db.prepare('SELECT COUNT(*) as count FROM users WHERE is_admin = 1').get() as { count: number }
			).count;
			if (adminCount <= 1) {
				return { error: 'Cannot remove the last remaining admin' };
			}
		}

		db.prepare('UPDATE users SET is_admin = ? WHERE id = ?').run(makeAdmin ? 1 : 0, targetId);
		if (actorId === targetId && !makeAdmin) {
			return { success: 'Admin role removed' };
		}
		return { success: makeAdmin ? 'Admin granted' : 'Admin removed' };
	}
};
