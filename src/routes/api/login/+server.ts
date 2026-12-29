import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import db from '$lib/db';
import { lucia } from '$lib/lucia';
import bcrypt from 'bcryptjs';
import { normalizeEmail } from '$lib/email';
import { clientAddress, rateLimit } from '$lib/rate-limit';
import { bootstrapAdmins, grantAdminIfListed } from '$lib/admin';

const INVALID = { error: 'Invalid email or password' };
const DUMMY_HASH = '$2b$10$suwnIgFfWkB/0Czl5rU5MuTt3JET4YZpUxItuVcli/ghpGplmWjEu';
const WINDOW_MS = 15 * 60 * 1000;

export const POST: RequestHandler = async (event) => {
	try {
		const { email, password } = await event.request.json();
		const normalizedEmail = typeof email === 'string' ? normalizeEmail(email) : null;

		if (!normalizedEmail || typeof password !== 'string' || !password || password.length > 128) {
			return json({ error: 'Missing email or password' }, { status: 400 });
		}

		const ip = clientAddress(event);
		if (
			!rateLimit(`login:ip:${ip}`, 20, WINDOW_MS) ||
			!rateLimit(`login:email:${normalizedEmail}`, 10, WINDOW_MS)
		) {
			return json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
		}

		const user = db
			.prepare('SELECT id, password_hash, email FROM users WHERE email = ? COLLATE NOCASE')
			.get(normalizedEmail) as { id: string; password_hash: string | null; email: string } | undefined;

		const isValid = await bcrypt.compare(password, user?.password_hash || DUMMY_HASH);
		if (!user?.password_hash || !isValid) {
			return json(INVALID, { status: 401 });
		}

		grantAdminIfListed(user.email);
		bootstrapAdmins();

		// Create session with Lucia
		const session = await lucia.createSession(user.id, {});
		const sessionCookie = lucia.createSessionCookie(session.id);
		event.cookies.set(sessionCookie.name, sessionCookie.value, {
			path: '.',
			...sessionCookie.attributes
		});

		return json({ success: true, userId: user.id });
	} catch (error: any) {
		return json({ error: 'Server error' }, { status: 500 });
	}
};

