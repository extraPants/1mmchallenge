import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import bcrypt from 'bcryptjs';
import db from '$lib/db';
import { lucia } from '$lib/lucia';
import { bootstrapAdmins, grantAdminIfListed } from '$lib/admin';
import { clientAddress, rateLimit } from '$lib/rate-limit';
import {
	deletePendingGoogleLink,
	getPendingGoogleLink,
	GOOGLE_LINK_COOKIE
} from '$lib/google-link';

const DUMMY_HASH = '$2b$10$suwnIgFfWkB/0Czl5rU5MuTt3JET4YZpUxItuVcli/ghpGplmWjEu';

export const load: PageServerLoad = async (event) => {
	const pending = getPendingGoogleLink(event.cookies.get(GOOGLE_LINK_COOKIE));
	if (!pending) {
		throw redirect(302, '/login?error=google');
	}
	return { email: pending.email };
};

export const actions: Actions = {
	default: async (event) => {
		const pending = getPendingGoogleLink(event.cookies.get(GOOGLE_LINK_COOKIE));
		if (!pending) {
			throw redirect(302, '/login?error=google');
		}

		const form = await event.request.formData();
		const password = form.get('password')?.toString() ?? '';
		if (!password || password.length > 128) {
			return fail(400, { error: 'Enter the password for this account.' });
		}

		const ip = clientAddress(event);
		if (
			!rateLimit(`google-link:ip:${ip}`, 10, 15 * 60 * 1000) ||
			!rateLimit(`google-link:user:${pending.user_id}`, 8, 15 * 60 * 1000)
		) {
			return fail(429, { error: 'Too many attempts. Try again later.' });
		}

		const user = db
			.prepare('SELECT id, email, sport, password_hash, google_id FROM users WHERE id = ?')
			.get(pending.user_id) as
			| {
					id: string;
					email: string;
					sport: string;
					password_hash: string | null;
					google_id: string | null;
			  }
			| undefined;

		const isValid = await bcrypt.compare(password, user?.password_hash || DUMMY_HASH);
		if (!user?.password_hash || !isValid) {
			return fail(401, { error: 'Invalid password' });
		}
		if (user.google_id && user.google_id !== pending.google_id) {
			deletePendingGoogleLink(pending.id);
			event.cookies.delete(GOOGLE_LINK_COOKIE, { path: '/' });
			throw redirect(302, '/login?error=google');
		}

		db.prepare('UPDATE users SET google_id = ? WHERE id = ?').run(pending.google_id, user.id);
		deletePendingGoogleLink(pending.id);
		event.cookies.delete(GOOGLE_LINK_COOKIE, { path: '/' });

		grantAdminIfListed(user.email);
		bootstrapAdmins();

		const session = await lucia.createSession(user.id, {});
		const sessionCookie = lucia.createSessionCookie(session.id);
		event.cookies.set(sessionCookie.name, sessionCookie.value, {
			path: '.',
			...sessionCookie.attributes
		});

		if (!user.sport || user.sport === 'Other') {
			throw redirect(302, '/profile/complete');
		}
		throw redirect(302, '/progress');
	}
};
