import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import db from '$lib/db';
import { lucia } from '$lib/lucia';
import bcrypt from 'bcryptjs';
import { generateId } from 'lucia';
import { normalizeEmail } from '$lib/email';
import { clientAddress, rateLimit } from '$lib/rate-limit';
import { bootstrapAdmins, grantAdminIfListed } from '$lib/admin';

export const POST: RequestHandler = async (event) => {
	try {
		const { name, email, password, sport } = await event.request.json();
		const normalizedEmail = typeof email === 'string' ? normalizeEmail(email) : null;

		if (!name || !normalizedEmail || !password || !sport) {
			return json({ error: 'Missing required fields' }, { status: 400 });
		}

		if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
			return json({ error: 'Password must be at least 6 characters' }, { status: 400 });
		}

		if (!rateLimit(`signup:ip:${clientAddress(event)}`, 5, 60 * 60 * 1000)) {
			return json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
		}

		const existing = db
			.prepare('SELECT id FROM users WHERE email = ? COLLATE NOCASE')
			.get(normalizedEmail) as { id: string } | undefined;

		if (existing) {
			return json({ error: 'Email already registered' }, { status: 400 });
		}

		// Hash password
		const passwordHash = await bcrypt.hash(password, 10);

		// Generate user ID
		const userId = generateId(15);

		// Create new user
		db.prepare(
			'INSERT INTO users (id, name, email, sport, password_hash, is_admin, group_id, show_on_public_leaderboard) VALUES (?, ?, ?, ?, ?, 0, NULL, 0)'
		).run(userId, name, normalizedEmail, sport, passwordHash);
		grantAdminIfListed(normalizedEmail);
		bootstrapAdmins();

		// Create session with Lucia
		const session = await lucia.createSession(userId, {});
		const sessionCookie = lucia.createSessionCookie(session.id);
		event.cookies.set(sessionCookie.name, sessionCookie.value, {
			path: '.',
			...sessionCookie.attributes
		});

		return json({ success: true, userId });
	} catch (error: any) {
		if (error.message?.includes('UNIQUE constraint')) {
			return json({ error: 'Email already registered' }, { status: 400 });
		}
		return json({ error: 'Server error' }, { status: 500 });
	}
};

