<svelte:head>
	<title>Release Notes · 1 Million Meter Challenge</title>
</svelte:head>

<div class="container">
	<p class="eyebrow">What’s new</p>
	<h1>Release Notes</h1>
	<p class="intro">
		The 1 Million Meter Challenge still starts with your chosen sport and a shared goal of 1,000,000
		meters. This release adds optional bodyweight challenges, clearer pacing, and a tighter mobile
		experience for the whole group.
	</p>

	<section class="card">
		<h2>Optional Bodyweight Challenges</h2>
		<p>
			Each year you can opt in to Pull-ups, Push-ups, Body squats, and Burpees. Goal tiers are fixed
			multiples of 5,000, and a custom annual target shows a live daily-rep preview before you save.
			You can also opt in to the <strong>5/10/15 Bundle</strong>, with a recommended goal of 12,000
			pull-ups, 24,000 push-ups, and 36,000 body squats. Set these in User Preferences, or on your
			first entry of the year.
		</p>
	</section>

	<section class="card">
		<h2>Compact All-in-One Leaderboard</h2>
		<p>
			Mobile cards are tighter, so the Top 3 fit at a glance. Each card keeps the meter bar up front
			and shows inline bodyweight strips as <strong>total / committed (pct%)</strong>. In-progress
			athletes see <strong>Needed/day</strong> and <strong>Est. finish</strong>. Once the 1M goal is
			done, the card shows <strong>Daily avg</strong> and the <strong>Completed</strong> date.
		</p>
	</section>

	<section class="card">
		<h2>Mobile-First Activity Logging</h2>
		<p>
			<strong>+ Log Activity</strong> opens one card for meters and opted-in bodyweight reps.
			Thumb-friendly activity pills, a one-tap <strong>Daily goal</strong> chip, and
			<strong>+5</strong> / <strong>+10</strong> / <strong>+15</strong> keep logging quick. If you
			opted into the <strong>5/10/15 Bundle</strong>, that pill sits right next to your sport and
			logs one set of 5 pull-ups, 10 push-ups, and 15 body squats together. Date and time stay collapsed as
			<strong>Today · Now</strong> until you need to change them. Recent Activity is filterable,
			starts with the latest few entries, and Show all opens every matching entry for the year.
		</p>
	</section>

	<section class="card">
		<h2>Your Bests vs. Group</h2>
		<p>
			Open a progress page to see <strong>Your Bests vs. Group</strong> for Best Day, Best Week, and
			Best Month. Meters and combined bodyweight reps sit together, compared with the rest of your
			group. Monthly and Weekly progress charts include a Y-axis scale and labeled bars.
		</p>
	</section>

	<section class="card">
		<h2>Group Leaderboards</h2>
		<p>
			When you sign in, you land on your own group leaderboard, such as Dads, Moms, or Kids. The
			heading shows your group name, so you can see how everyone in the group is tracking.
		</p>
	</section>
</div>

<style>
	.container {
		max-width: 720px;
		margin: 0 auto;
		padding: 1rem 0.85rem 1.5rem;
	}

	.eyebrow {
		text-align: center;
		color: #b22234;
		font-weight: 700;
		font-size: 0.82rem;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		margin-bottom: 0.25rem;
	}

	h1 {
		text-align: center;
		font-size: 1.7rem;
		color: #002868;
		margin-bottom: 0.55rem;
	}

	.intro {
		text-align: center;
		color: #44557a;
		margin: 0 auto 1rem;
		max-width: 38rem;
	}

	.card {
		background: white;
		border: 2px solid #002868;
		border-radius: 0.65rem;
		padding: 0.9rem 0.95rem;
		margin-bottom: 0.75rem;
	}

	h2 {
		font-size: 1.05rem;
		color: #002868;
		margin-bottom: 0.4rem;
	}

	.card p {
		color: #33415c;
		font-size: 0.95rem;
	}

	@media (min-width: 768px) {
		.container {
			padding: 1.75rem 1.25rem 2rem;
		}

		h1 {
			font-size: 2.1rem;
		}
	}

	:global([data-theme='dark']) h1,
	:global([data-theme='dark']) h2 {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .intro,
	:global([data-theme='dark']) .card p {
		color: #c5d0e6;
	}

	:global([data-theme='dark']) .card {
		background: #1e2749;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .eyebrow {
		color: #ff8a8a;
	}
</style>
