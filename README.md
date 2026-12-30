# 1 Million Meter Challenge

A SvelteKit web application for tracking progress towards a 1 million meter challenge across various sports, with optional bodyweight challenges, unified pacing, and admin-managed groups.

## Features

### Authentication
- **Signup/Login**: Email and password authentication with secure password hashing (bcryptjs)
- **Google OAuth**: Sign in with Google account. If that email already has a password account, Google is linked only after the existing password is confirmed.
- **Session Management**: Secure session-based authentication using Lucia

### Leaderboard
- **Public Leaderboard**: Logged-out visitors see only users with public visibility enabled
- **Group Leaderboards**: Logged-in users with a group see that group's leaderboard. Unassigned logged-in users see the public leaderboard and a notice that they are waiting to be added to a group
- **Current Year Focus**: Leaderboard shows progress for the current year only
- **Activity Tabs**: Keep the 1M meter board primary, with optional Pull-ups, Push-ups, Body squats, and Burpees views
- **Statistics Display**:
  - Total meters or reps for the year
  - Ahead/behind schedule versus the pro-rated annual target
  - Estimated completion date from year-to-date pace
  - Progress percentage with visual progress bars
- **User Detail Pages**: Click on any visible user to view detailed progress by year

### Progress Logging
- **Flexible Entry**: Log progress in meters or miles (automatic conversion)
- **Multiple Entries Per Day**: Log multiple workouts in a single day
- **Timestamps**: All entries include date and time (Eastern Time)
- **Edit & Delete**: Users can edit or delete their own entries
- **Recent Entries**: `/progress` shows the 5 most recent current-year meter and bodyweight entries, then **Show all** expands to every matching entry for the year
- **Optional Bodyweight Challenges**: Independently opt in to pull-ups, push-ups, body squats, and/or burpees for the current year, then log reps the same way
- **5/10/15 Bundle**: Opt in explicitly for the year, with a recommended goal of 12,000 pull-ups, 24,000 push-ups, and 36,000 body squats. `/progress` then shows a 5/10/15 Bundle pill next to the sport. Recent Activity groups that set on the All filter and still shows each activity's reps when filtered.

### Bodyweight Tiers
Preset annual targets are fixed multiples of 5,000. The UI shows the approximate daily reps required, calculated as annual target divided by the days in the selected year.

| Activity | Starter | Standard | Stretch |
| --- | --- | --- | --- |
| Pull-ups | 5,000/yr (~14/day) | 10,000/yr (~27/day) | 15,000/yr (~41/day) |
| Push-ups | 5,000/yr (~14/day) | 10,000/yr (~27/day) | 15,000/yr (~41/day) |
| Body squats | 10,000/yr (~27/day) | 15,000/yr (~41/day) | 20,000/yr (~55/day) |
| Burpees | 5,000/yr (~14/day) | 10,000/yr (~27/day) | 15,000/yr (~41/day) |

Users can also set a custom annual rep target for any opted-in activity. The daily reps preview updates as they type, before they save.

### User Profile
- **Update Display Name**: Change your display name anytime
- **Change Sport**: Update your sport (deletes all current year meter entries)
- **Sport Selection on First Entry**: Change your sport when logging your first entry of a new year
- **Bodyweight Settings**: Opt in or out of optional activities and choose a tier or custom target
- **Account Deletion**: Permanently delete your account and all associated data

### Statistics & Tracking
- **Total Progress**: Track progress towards 1 million meters and any committed bodyweight goals
- **Ahead / Behind Schedule**: Compare year-to-date totals with the pro-rated target for today's date, including leap years
- **Expected Completion**: Project a finish date from year-to-date pace, last 30 days, and last 7 days
- **Year-by-Year View**: View progress filtered by year on user detail pages

### Groups, Visibility, and Admin
- Admins can create, rename, and delete groups such as Dads, Moms, or Kids
- Admins assign users to groups, toggle public leaderboard visibility, and promote or demote other admins
- Existing users present at migration time stay on the public leaderboard and are placed in a default **Dads** group
- New signups start unassigned and hidden from the public leaderboard until an admin assigns them and/or enables public visibility
- Unassigned logged-in users can still log progress and view the public leaderboard

### User Experience
- **Dark Mode**: Toggle between light and dark themes
- **Mobile Responsive**: Optimized for both desktop and mobile devices
- **USA Patriotic Theme**: Red, white, and blue color scheme
- **Accessible**: Proper form labels and keyboard navigation

## Tech Stack

- **SvelteKit** - Full-stack framework
- **Svelte 5** - Reactive UI framework with runes
- **TypeScript** - Type safety
- **SQLite** (better-sqlite3) - Database
- **Lucia Auth** - Secure authentication library
- **Arctic** - OAuth provider library (Google OAuth)
- **bcryptjs** - Password hashing

## Getting Started

### Prerequisites

- Node.js 18+
- npm

### Installation

1. Install dependencies:
```sh
npm install
```

2. Copy `.env.example` to `.env` and set any optional values:
   - See `GOOGLE_OAUTH_SETUP.md` for Google OAuth
   - Set `ADMIN_EMAILS` to a comma-separated list of admin emails

3. Start the development server:
```sh
npm run dev

# or open in browser automatically
npm run dev -- --open
```

The app will be available at `http://localhost:5173`

### Database

The SQLite database (`dev.db` for development, `prod.db` for production) will be automatically created on first run. Schema updates run automatically on startup and are safe for existing databases with live users and progress entries.

Tables:

- `users`: id, name, email, sport, password_hash, google_id, is_admin, group_id, show_on_public_leaderboard, created_at
- `sessions`: Lucia sessions
- `progress_entries`: meter/mile workout entries
- `groups`: named leaderboard groups
- `bodyweight_goals`: per-user, per-year optional activity commitments
- `bodyweight_entries`: bodyweight rep logs

#### Migration notes

On first startup after this upgrade:

1. Existing users keep all meter entries.
2. Existing users are assigned to a seeded **Dads** group.
3. Existing users remain visible on the public non-logged-in leaderboard (`show_on_public_leaderboard = 1`).
4. New users created after the upgrade start with `group_id = NULL` and `show_on_public_leaderboard = 0`.

### Demo preview data

Production deployments such as `1mm.extrapants.com` never insert sample users by default.

To load realistic preview data into an empty database, set `SEED_DEMO_DATA=1` and `SEED_DEMO_PASSWORD` in the environment, then start the app. The seed creates Dads, Moms, and Kids groups, public and hidden users, meter history, and optional bodyweight logs. Demo accounts include `admin@demo.local` and `ben.cole@demo.local`. Keep the preview password out of git and out of production.

A Grok Build preview host cannot keep SQLite files across restarts. Seed it only with the same opt-in environment variables, never by default. That path is separate from the live production site.

### Admin bootstrap

Set `ADMIN_EMAILS` to a comma-separated list of emails. Matching accounts are granted admin on startup and again at login.

If `ADMIN_EMAILS` is unset and the database has no admin yet, the earliest existing user is promoted automatically. After that, use `/admin` to promote or demote other admins. The last remaining admin cannot be removed.

## Usage

1. **Sign Up**: Visit `/signup` to create an account with your name, email, password, and sport
2. **Log In**: Visit `/login` to sign in, or use "Continue with Google" for OAuth
3. **View Leaderboard**: The home page (`/`) displays the current year leaderboard. Release notes are public at `/release-notes`.
4. **Log Progress**: Visit `/progress` to log meters or miles and any opted-in bodyweight reps from one mobile-friendly Log Activity card. Below that card, `/progress` shows the same compact pacing summary, group bests, monthly/weekly chart, and recent activity used on user detail pages. Bodyweight challenge selection stays in User Preferences, or on the first entry of the year.
5. **View User Details**: Click on any visible user in the leaderboard to see their detailed progress by year
6. **Manage Profile**: Click on your name in the navbar to access profile settings
7. **Admin**: Admins see an Admin link in the navbar and can open `/admin`

## Building for Production

```sh
npm run build
npm run preview
```

The production build uses the `@sveltejs/adapter-node` adapter.

### Environment Variables

For production, set these environment variables:

- `GOOGLE_CLIENT_ID` - Google OAuth Client ID (optional, for Google sign-in)
- `GOOGLE_CLIENT_SECRET` - Google OAuth Client Secret (optional, for Google sign-in)
- `PUBLIC_APP_URL` - Your application's public URL (for OAuth redirects)
- `ADMIN_EMAILS` - Comma-separated emails granted admin (recommended)
- `DATABASE_PATH` - Optional SQLite file path override

## Project Structure

```
src/
├── lib/
│   ├── db.ts              # Database setup, schema, and migrations
│   ├── migrate.ts         # Groups, admin, visibility, and bodyweight migrations
│   ├── pacing.ts          # Ahead/behind and completion-date calculations
│   ├── bodyweight.ts      # Optional activity tiers and annual targets
│   ├── auth.ts            # Authentication utilities (Lucia wrapper)
│   ├── lucia.ts           # Lucia authentication configuration
│   ├── auth-google.ts     # Google OAuth provider setup
│   ├── timezone.ts        # Eastern Time conversion utilities
│   ├── stores/
│   │   └── theme.ts       # Dark mode theme store
│   └── components/
│       ├── Navbar.svelte
│       ├── PacingSummary.svelte
│       └── BodyweightGoals.svelte
└── routes/
    ├── +page.svelte       # Home page (leaderboard)
    ├── +layout.svelte     # Main layout with navbar and footer
    ├── release-notes/     # Public release notes
    ├── signup/            # Signup page
    ├── login/             # Login page
    │   └── google/        # Google OAuth callback
    ├── progress/          # Progress logging page
    ├── profile/           # User preferences page
    │   └── complete/      # Profile completion (for OAuth users)
    ├── user/[id]/         # User detail page (by year)
    ├── admin/             # Group, visibility, and admin management
    └── api/               # API routes
        ├── signup/
        ├── login/
        ├── logout/
        ├── profile/
        ├── entries/[id]/
        └── bodyweight/
```

## Notes

- The database file is excluded from git (see `.gitignore`)
- Sessions are managed by Lucia with secure HTTP-only cookies
- In production, cookies are automatically set to secure (HTTPS only)
- All timestamps are stored in UTC and displayed in Eastern Time
- Leaderboard shows current year progress only
- Users can change their sport on the first entry of each new year
- Changing sport in profile settings deletes all meter entries for the current year
- Bodyweight logs are independent of the chosen meter sport

## License

Private project
