import { Lucia } from 'lucia';
import { BetterSqlite3Adapter } from '@lucia-auth/adapter-sqlite';
import db from './db';
import { dev } from '$app/environment';

const adapter = new BetterSqlite3Adapter(db, {
	user: 'users',
	session: 'sessions'
});

export const lucia = new Lucia(adapter, {
	sessionCookie: {
		attributes: {
			secure: !dev
		}
	},
	getUserAttributes: (attributes) => {
		return {
			name: attributes.name,
			email: attributes.email,
			sport: attributes.sport,
			isAdmin: Boolean(attributes.is_admin),
			groupId: attributes.group_id ?? null,
			showOnPublicLeaderboard: Boolean(attributes.show_on_public_leaderboard)
		};
	}
});

declare module 'lucia' {
	interface Register {
		Lucia: typeof lucia;
		DatabaseUserAttributes: {
			name: string;
			email: string;
			sport: string;
			google_id: string | null;
			is_admin: number;
			group_id: number | null;
			show_on_public_leaderboard: number;
		};
	}
}

