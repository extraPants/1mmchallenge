import { redirect, isRedirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createGoogleAuth } from '$lib/auth-google';
import { lucia } from '$lib/lucia';
import db from '$lib/db';
import { generateId } from 'lucia';
import { normalizeEmail } from '$lib/email';
import { bootstrapAdmins, grantAdminIfListed } from '$lib/admin';
import { createPendingGoogleLink, GOOGLE_LINK_COOKIE } from '$lib/google-link';
import { dev } from '$app/environment';

export const GET: RequestHandler = async (event) => {
	const code = event.url.searchParams.get('code');
	const state = event.url.searchParams.get('state');
	const storedState = event.cookies.get('google_oauth_state') ?? null;
	const storedCodeVerifier = event.cookies.get('google_oauth_code_verifier') ?? null;

	event.cookies.delete('google_oauth_state', { path: '/' });
	event.cookies.delete('google_oauth_code_verifier', { path: '/' });

	if (!code || !state || !storedState || state !== storedState || !storedCodeVerifier) {
		throw redirect(302, '/login?error=invalid_request');
	}

	try {
		const googleAuth = createGoogleAuth(event.url);
		const tokens = await googleAuth.validateAuthorizationCode(code, storedCodeVerifier);
		
		// Get user info from Google
		const googleUserResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
			headers: {
				Authorization: `Bearer ${tokens.accessToken()}`
			}
		});
		
		if (!googleUserResponse.ok) {
			throw new Error('Failed to fetch user info from Google');
		}
		
		const googleUser = await googleUserResponse.json() as {
			sub: string;
			name?: string;
			email?: string;
			email_verified?: boolean;
		};
		const email = googleUser.email ? normalizeEmail(googleUser.email) : null;

		// Unverified Google emails must not create or take over a local account.
		if (!googleUser.sub || !email || googleUser.email_verified !== true) {
			throw redirect(302, '/login?error=google');
		}

		// Check if user exists by Google ID
		const existingUser = db
			.prepare('SELECT * FROM users WHERE google_id = ?')
			.get(googleUser.sub) as
			| {
					id: string;
					name: string;
					email: string;
					sport: string;
					google_id: string | null;
			  }
			| undefined;

		let userId: string;

		if (existingUser) {
			userId = existingUser.id;
		} else {
			// Check if user exists by email
			const existingByEmail = db
				.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE')
				.get(email) as
				| {
						id: string;
						name: string;
						email: string;
						sport: string;
						google_id: string | null;
						password_hash: string | null;
				  }
				| undefined;

			if (existingByEmail) {
				if (existingByEmail.google_id && existingByEmail.google_id !== googleUser.sub) {
					throw redirect(302, '/login?error=google');
				}
				if (existingByEmail.google_id === googleUser.sub) {
					userId = existingByEmail.id;
				} else if (existingByEmail.password_hash) {
					const pendingId = createPendingGoogleLink(existingByEmail.id, googleUser.sub, email);
					event.cookies.set(GOOGLE_LINK_COOKIE, pendingId, {
						path: '/',
						httpOnly: true,
						sameSite: 'lax',
						secure: !dev,
						maxAge: 60 * 10
					});
					throw redirect(302, '/login/google/link');
				} else {
					throw redirect(302, '/login?error=google');
				}
			} else {
				userId = generateId(15);
				db.prepare(
					'INSERT INTO users (id, name, email, sport, google_id, is_admin, group_id, show_on_public_leaderboard) VALUES (?, ?, ?, ?, ?, 0, NULL, 0)'
				).run(userId, googleUser.name || email, email, 'Other', googleUser.sub);
			}
		}

		grantAdminIfListed(email);
		bootstrapAdmins();

		const session = await lucia.createSession(userId, {});
		const sessionCookie = lucia.createSessionCookie(session.id);

		event.cookies.set(sessionCookie.name, sessionCookie.value, {
			path: '.',
			...sessionCookie.attributes
		});

		// Check if user needs to complete profile (new user or sport is 'Other')
		const user = db.prepare('SELECT sport FROM users WHERE id = ?').get(userId) as { sport: string } | undefined;
		if (!user || user.sport === 'Other') {
			throw redirect(302, '/profile/complete');
		}

		throw redirect(302, '/progress');
	} catch (e) {
		// Re-throw redirects (they're thrown as errors in SvelteKit)
		if (isRedirect(e)) {
			throw e;
		}
		console.error('Google OAuth error:', e);
		throw redirect(302, '/login?error=server_error');
	}
};

