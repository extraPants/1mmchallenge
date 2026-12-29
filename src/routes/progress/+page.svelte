<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { untrack } from 'svelte';
	import type { PageData } from './$types';
	import { formatEasternDateTime, getEasternDate, getEasternTime } from '$lib/timezone';
	import PacingSummary from '$lib/components/PacingSummary.svelte';
	import BodyweightGoals from '$lib/components/BodyweightGoals.svelte';
	import {
		activityLabel,
		setSizeForGoal,
		type BodyweightActivity
	} from '$lib/bodyweight';

	let { data }: { data: PageData } = $props();

	const MILES_TO_METERS = 1609.34;
	const ACTIVITY_STORAGE_KEY = 'progress-log-activity';

	type LogActivity = 'meters' | BodyweightActivity;
	type RecentFilter = 'all' | LogActivity;

	type RecentItem = {
		key: string;
		kind: 'meters' | 'bodyweight';
		id: number;
		activityKey: LogActivity;
		activityLabel: string;
		amountLabel: string;
		meters?: number;
		reps?: number;
		activity?: BodyweightActivity;
		entry_date: string;
		entry_time: string | null;
		entry_timestamp: string | null;
		created_at: string;
	};

	let selectedActivity = $state<LogActivity>('meters');
	let unit = $state<'meters' | 'miles'>('meters');
	let meters = $state('');
	let miles = $state('');
	let reps = $state('');
	let date = $state(getEasternDate());
	let time = $state(getEasternTime());
	let showWhen = $state(false);
	let whenCustomized = $state(false);
	let sport = $state(untrack(() => data.user?.sport || 'Other'));
	let logError = $state('');
	let logSuccess = $state('');
	let saving = $state(false);
	let recentFilter = $state<RecentFilter>('all');
	let showAllRecent = $state(false);
	const RECENT_PREVIEW_COUNT = 8;

	let editingKey = $state<string | null>(null);
	let editMeters = $state('');
	let editMiles = $state('');
	let editReps = $state('');
	let editDate = $state('');
	let editTime = $state('');
	let editUnit = $state<'meters' | 'miles'>('meters');
	let editActivity = $state<BodyweightActivity | ''>('');

	const today = $derived(getEasternDate());
	const sportName = $derived(displaySport(sport || data.user.sport));
	const selectedGoal = $derived(data.goals.find((goal) => goal.activity === selectedActivity));
	const setSize = $derived(selectedGoal ? setSizeForGoal(selectedGoal, data.currentYear) : 0);
	const whenLabel = $derived(
		whenCustomized ? `${date === today ? 'Today' : formatShortDate(date)} · ${formatClock(time)}` : 'Today · Now'
	);
	const recentItems = $derived(buildRecentItems());
	const filteredRecent = $derived(
		recentFilter === 'all' ? recentItems : recentItems.filter((item) => item.activityKey === recentFilter)
	);
	const visibleRecent = $derived(showAllRecent ? filteredRecent : filteredRecent.slice(0, RECENT_PREVIEW_COUNT));
	const showActivitySelector = $derived(data.goals.length > 0);
	const showRecentFilters = $derived(data.goals.length > 0);

	$effect(() => {
		const stored = readStoredActivity();
		if (stored && (stored === 'meters' || data.goals.some((goal) => goal.activity === stored))) {
			selectedActivity = stored;
		} else {
			selectedActivity = 'meters';
		}
	});

	function displaySport(value: string): string {
		return value === 'Run_Walk_int' ? 'Run/Walk' : value;
	}

	function formatShortDate(isoDate: string): string {
		const [year, month, day] = isoDate.split('-');
		return `${month}/${day}/${year}`;
	}

	function formatClock(value: string): string {
		const [hours, minutes] = value.split(':').map(Number);
		if (Number.isNaN(hours) || Number.isNaN(minutes)) return value;
		const suffix = hours >= 12 ? 'PM' : 'AM';
		const hour12 = hours % 12 || 12;
		return `${hour12}:${String(minutes).padStart(2, '0')} ${suffix}`;
	}

	function readStoredActivity(): LogActivity | null {
		if (typeof sessionStorage === 'undefined') return null;
		const stored = sessionStorage.getItem(ACTIVITY_STORAGE_KEY);
		if (stored === 'meters' || stored === 'pullups' || stored === 'pushups' || stored === 'squats' || stored === 'burpees') {
			return stored;
		}
		return null;
	}

	function selectActivity(activity: LogActivity) {
		selectedActivity = activity;
		logError = '';
		if (typeof sessionStorage !== 'undefined') {
			sessionStorage.setItem(ACTIVITY_STORAGE_KEY, activity);
		}
	}

	function handleMetersInput() {
		if (meters) {
			const metersValue = parseFloat(meters);
			if (!isNaN(metersValue) && metersValue > 0) {
				miles = (metersValue / MILES_TO_METERS).toFixed(2);
			}
		} else {
			miles = '';
		}
	}

	function handleMilesInput() {
		if (miles) {
			const milesValue = parseFloat(miles);
			if (!isNaN(milesValue) && milesValue > 0) {
				meters = (milesValue * MILES_TO_METERS).toFixed(2);
			}
		} else {
			meters = '';
		}
	}

	function currentReps(): number {
		const value = Math.round(Number(reps));
		return Number.isFinite(value) && value > 0 ? value : 0;
	}

	function fillOrAddSet() {
		const current = currentReps();
		reps = String(current > 0 ? current + setSize : setSize);
	}

	function addReps(amount: number) {
		reps = String(currentReps() + amount);
	}

	function resetWhen() {
		date = getEasternDate();
		time = getEasternTime();
		showWhen = false;
		whenCustomized = false;
	}

	function markWhenChanged() {
		whenCustomized = date !== getEasternDate() || time !== getEasternTime();
	}

	function buildRecentItems(): RecentItem[] {
		const meterItems: RecentItem[] = data.entries.map((entry) => ({
			key: `meters-${entry.id}`,
			kind: 'meters',
			id: entry.id,
			activityKey: 'meters',
			activityLabel: sportName,
			amountLabel: `${entry.meters.toLocaleString()}m`,
			meters: entry.meters,
			entry_date: entry.entry_date,
			entry_time: entry.entry_time,
			entry_timestamp: entry.entry_timestamp,
			created_at: entry.created_at
		}));
		const bodyItems: RecentItem[] = data.bodyweightEntries.map((entry) => ({
			key: `bodyweight-${entry.id}`,
			kind: 'bodyweight',
			id: entry.id,
			activityKey: entry.activity,
			activityLabel: activityLabel(entry.activity),
			amountLabel: `${entry.reps.toLocaleString()} reps`,
			reps: entry.reps,
			activity: entry.activity,
			entry_date: entry.entry_date,
			entry_time: entry.entry_time,
			entry_timestamp: entry.entry_timestamp,
			created_at: entry.created_at
		}));
		return [...meterItems, ...bodyItems].sort((a, b) => recentSortValue(b) - recentSortValue(a));
	}

	function recentSortValue(item: RecentItem): number {
		if (item.entry_timestamp) return new Date(item.entry_timestamp).getTime();
		if (item.created_at) return new Date(item.created_at).getTime();
		return new Date(`${item.entry_date}T${item.entry_time || '12:00'}:00`).getTime();
	}

	function displayWhen(item: RecentItem): { date: string; time: string } {
		return item.entry_timestamp
			? formatEasternDateTime(item.entry_timestamp)
			: { date: item.entry_date, time: item.entry_time || '—' };
	}

	async function submitLog() {
		logError = '';
		logSuccess = '';
		saving = true;
		try {
			if (selectedActivity === 'meters') {
				const metersValue = Math.round(parseFloat(meters));
				if (!metersValue || metersValue <= 0) {
					logError = 'Please enter a valid number of meters (minimum 1)';
					return;
				}
				const res = await fetch('/api/entries', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						meters: metersValue,
						date,
						time,
						sport: data.isFirstEntryOfYear ? sport : undefined
					})
				});
				const result = await res.json();
				if (!res.ok) {
					logError = result.error || 'Failed to save progress';
					return;
				}
				meters = '';
				miles = '';
				logSuccess = `${metersValue.toLocaleString()}m logged.`;
			} else {
				const repsValue = Math.round(Number(reps));
				if (!repsValue || repsValue <= 0) {
					logError = 'Please enter a valid number of reps (minimum 1)';
					return;
				}
				const res = await fetch('/api/bodyweight/entries', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						activity: selectedActivity,
						reps: repsValue,
						date,
						time
					})
				});
				const result = await res.json();
				if (!res.ok) {
					logError = result.error || 'Failed to log reps';
					return;
				}
				reps = '';
				logSuccess = `${repsValue.toLocaleString()} ${activityLabel(selectedActivity).toLowerCase()} logged.`;
			}
			resetWhen();
			await invalidateAll();
			setTimeout(() => {
				logSuccess = '';
			}, 2500);
		} catch {
			logError = 'An error occurred. Please try again.';
		} finally {
			saving = false;
		}
	}

	function startEdit(item: RecentItem) {
		editingKey = item.key;
		const displayTime = displayWhen(item);
		editDate = displayTime.date;
		editTime = displayTime.time === '—' ? '12:00' : displayTime.time;
		if (item.kind === 'meters') {
			editMeters = String(item.meters ?? '');
			editMiles = ((item.meters ?? 0) / MILES_TO_METERS).toFixed(2);
			editUnit = 'meters';
		} else {
			editReps = String(item.reps ?? '');
			editActivity = item.activity ?? '';
		}
	}

	function cancelEdit() {
		editingKey = null;
	}

	function handleEditMetersInput() {
		if (editMeters) {
			const metersValue = parseFloat(editMeters);
			if (!isNaN(metersValue) && metersValue > 0) {
				editMiles = (metersValue / MILES_TO_METERS).toFixed(2);
			}
		} else {
			editMiles = '';
		}
	}

	function handleEditMilesInput() {
		if (editMiles) {
			const milesValue = parseFloat(editMiles);
			if (!isNaN(milesValue) && milesValue > 0) {
				editMeters = (milesValue * MILES_TO_METERS).toFixed(2);
			}
		} else {
			editMeters = '';
		}
	}

	async function saveEdit(item: RecentItem) {
		try {
			if (item.kind === 'meters') {
				const res = await fetch(`/api/entries/${item.id}`, {
					method: 'PUT',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						meters: Math.round(parseFloat(editMeters)),
						date: editDate,
						time: editTime
					})
				});
				const result = await res.json();
				if (!res.ok) {
					alert(result.error || 'Failed to update entry');
					return;
				}
			} else {
				if (!editActivity) return;
				const res = await fetch(`/api/bodyweight/entries/${item.id}`, {
					method: 'PUT',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						activity: editActivity,
						reps: Number(editReps),
						date: editDate,
						time: editTime
					})
				});
				const result = await res.json();
				if (!res.ok) {
					alert(result.error || 'Failed to update entry');
					return;
				}
			}
			editingKey = null;
			await invalidateAll();
		} catch {
			alert('An error occurred. Please try again.');
		}
	}

	async function deleteItem(item: RecentItem) {
		if (!confirm('Are you sure you want to delete this entry?')) return;
		try {
			const url = item.kind === 'meters' ? `/api/entries/${item.id}` : `/api/bodyweight/entries/${item.id}`;
			const res = await fetch(url, { method: 'DELETE' });
			const result = await res.json();
			if (!res.ok) {
				alert(result.error || 'Failed to delete entry');
				return;
			}
			if (editingKey === item.key) editingKey = null;
			await invalidateAll();
		} catch {
			alert('An error occurred. Please try again.');
		}
	}
</script>

<div class="container">
	<h1>Log Activity</h1>
	<p class="welcome">Welcome, {data.user.name}!</p>
	<p class="sport">{sportName} · {data.currentYear}</p>
	{#if data.awaitingGroup}
		<div class="notice">
			An admin still needs to assign you to a group. You can keep logging progress in the meantime.
		</div>
	{/if}

	<section class="log-card">
		<h2>Log Activity</h2>

		{#if showActivitySelector}
			<div
				class="activity-selector"
				class:segmented={data.goals.length === 1}
				class:pills={data.goals.length > 1}
				role="tablist"
				aria-label="Activity to log"
			>
				<button
					type="button"
					class="activity-pill"
					class:active={selectedActivity === 'meters'}
					role="tab"
					aria-selected={selectedActivity === 'meters'}
					onclick={() => selectActivity('meters')}
				>
					{sportName}
				</button>
				{#each data.goals as goal}
					<button
						type="button"
						class="activity-pill"
						class:active={selectedActivity === goal.activity}
						role="tab"
						aria-selected={selectedActivity === goal.activity}
						onclick={() => selectActivity(goal.activity)}
					>
						{activityLabel(goal.activity)}
					</button>
				{/each}
			</div>
		{/if}

		{#if selectedActivity === 'meters'}
			<div class="amount-row">
				<label class="sr-only" for="distance">Distance</label>
				{#if unit === 'meters'}
					<input
						id="distance"
						class="amount-input"
						type="text"
						inputmode="decimal"
						autocomplete="off"
						bind:value={meters}
						oninput={handleMetersInput}
						placeholder="Meters"
					/>
				{:else}
					<input
						id="distance"
						class="amount-input"
						type="text"
						inputmode="decimal"
						autocomplete="off"
						bind:value={miles}
						oninput={handleMilesInput}
						placeholder="Miles"
					/>
				{/if}
				<div class="unit-toggle" role="group" aria-label="Distance unit">
					<button type="button" class:active={unit === 'meters'} onclick={() => (unit = 'meters')}>Meters</button>
					<button type="button" class:active={unit === 'miles'} onclick={() => (unit = 'miles')}>Miles</button>
				</div>
			</div>
			{#if unit === 'meters' && meters}
				<p class="conversion-hint">≈ {parseFloat(miles || '0').toLocaleString(undefined, { maximumFractionDigits: 2 })} miles</p>
			{:else if unit === 'miles' && miles}
				<p class="conversion-hint">≈ {parseFloat(meters || '0').toLocaleString(undefined, { maximumFractionDigits: 0 })} meters</p>
			{/if}
		{:else}
			<div class="amount-row">
				<label class="sr-only" for="reps">Reps</label>
				<input
					id="reps"
					class="amount-input"
					type="text"
					inputmode="numeric"
					autocomplete="off"
					bind:value={reps}
					placeholder="Reps"
				/>
			</div>
			<div class="chip-row" aria-label="Quick rep amounts">
				<button type="button" class="chip" onclick={fillOrAddSet}>{setSize} · 1 set</button>
				<button type="button" class="chip" onclick={() => addReps(5)}>+5</button>
				<button type="button" class="chip" onclick={() => addReps(10)}>+10</button>
				<button type="button" class="chip" onclick={() => addReps(15)}>+15</button>
			</div>
		{/if}

		<button type="button" class="when-toggle" onclick={() => (showWhen = !showWhen)}>
			{#if showWhen}
				Hide date/time · {whenLabel}
			{:else}
				Logging for {whenLabel} · Change date/time
			{/if}
		</button>
		{#if showWhen}
			<div class="when-fields">
				<div class="form-group">
					<label for="date">Date</label>
					<input type="date" id="date" bind:value={date} onchange={markWhenChanged} />
				</div>
				<div class="form-group">
					<label for="time">Time (Eastern Time)</label>
					<input type="time" id="time" bind:value={time} onchange={markWhenChanged} />
				</div>
			</div>
		{/if}

		{#if data.isFirstEntryOfYear && selectedActivity === 'meters'}
			<div class="form-group sport-change-notice">
				<div class="sport-notice">
					This is your first meter entry for {data.currentYear}. You can change your sport for this year.
				</div>
				<label for="sport">Sport</label>
				<select id="sport" bind:value={sport}>
					<option value="Cycling">Cycling</option>
					<option value="Rowing">Rowing</option>
					<option value="Rucking">Rucking</option>
					<option value="Running">Running</option>
					<option value="Run_Walk_int">Run/Walk intervals</option>
					<option value="Skiing">Skiing</option>
					<option value="Swimming">Swimming</option>
					<option value="Other">Other</option>
				</select>
			</div>
		{/if}

		{#if logError}<div class="error">{logError}</div>{/if}
		{#if logSuccess}<div class="success">{logSuccess}</div>{/if}

		<button type="button" class="btn btn-primary" onclick={submitLog} disabled={saving}>
			{saving ? 'Saving...' : selectedActivity === 'meters' ? `Log ${sportName}` : `Log ${activityLabel(selectedActivity)}`}
		</button>
	</section>

	{#if data.isFirstEntryOfYear}
		<section class="log-card secondary-card">
			<h2>Optional bodyweight challenges ({data.currentYear})</h2>
			<p class="hint">You can choose optional bodyweight challenges with your first entry of the year. After that, change them in User Preferences.</p>
			<BodyweightGoals year={data.currentYear} goals={data.goals} />
		</section>
	{:else if data.goals.length === 0}
		<p class="hint center">Optional bodyweight challenges can be added in <a href="/profile">User Preferences</a>.</p>
	{/if}

	<section class="pacing-section">
		<h2>Your Pacing</h2>
		<div class="stats">
			<details class="pacing-details" open>
				<summary>1M meters ({data.currentYear} · {sportName})</summary>
				<PacingSummary pacing={data.pacing} title={`1M meters (${data.currentYear} · ${sportName})`} />
			</details>
			{#each data.bodyweightPacing as item}
				<details class="pacing-details" open>
					<summary>{activityLabel(item.activity)} ({data.currentYear} · {item.tier})</summary>
					<PacingSummary
						pacing={item.pacing}
						title={`${activityLabel(item.activity)} (${data.currentYear} · ${item.tier})`}
					/>
				</details>
			{/each}
		</div>
	</section>

	<section class="recent-section">
		<h2>Recent Activity</h2>
		{#if showRecentFilters}
			<div class="filter-row" role="tablist" aria-label="Filter recent activity">
				<button type="button" class="filter-pill" class:active={recentFilter === 'all'} onclick={() => { recentFilter = 'all'; showAllRecent = false; }}>All</button>
				<button type="button" class="filter-pill" class:active={recentFilter === 'meters'} onclick={() => { recentFilter = 'meters'; showAllRecent = false; }}>{sportName}</button>
				{#each data.goals as goal}
					<button
						type="button"
						class="filter-pill"
						class:active={recentFilter === goal.activity}
						onclick={() => { recentFilter = goal.activity; showAllRecent = false; }}
					>
						{activityLabel(goal.activity)}
					</button>
				{/each}
			</div>
		{/if}

		{#if filteredRecent.length > 0}
			<div class="table-container">
				<table>
					<thead>
						<tr>
							<th>Date</th>
							<th>Time (ET)</th>
							<th>Activity</th>
							<th>Amount</th>
							<th>Actions</th>
						</tr>
					</thead>
					<tbody>
						{#each visibleRecent as item}
							{@const displayTime = displayWhen(item)}
							{#if editingKey === item.key}
								<tr class="editing-row">
									<td colspan="5">
										{@render editForm(item)}
									</td>
								</tr>
							{:else}
								<tr>
									<td>{formatShortDate(displayTime.date)}</td>
									<td>{displayTime.time}</td>
									<td><span class="activity-tag">{item.activityLabel}</span></td>
									<td>{item.amountLabel}</td>
									<td class="actions-cell">
										<button type="button" onclick={() => startEdit(item)} class="btn-edit">Edit</button>
										<button type="button" onclick={() => deleteItem(item)} class="btn-delete">Delete</button>
									</td>
								</tr>
							{/if}
						{/each}
					</tbody>
				</table>
			</div>

			<div class="card-container">
				{#each visibleRecent as item}
					{@const displayTime = displayWhen(item)}
					{#if editingKey === item.key}
						<div class="entry-card editing">
							{@render editForm(item)}
						</div>
					{:else}
						<div class="entry-card">
							<div class="entry-card-header">
								<div class="entry-date-time">
									<div class="entry-date">{formatShortDate(displayTime.date)}</div>
									<div class="entry-time">{displayTime.time} ET</div>
								</div>
								<div class="entry-amount">
									<span class="activity-tag">{item.activityLabel}</span>
									<div class="entry-meters">{item.amountLabel}</div>
								</div>
							</div>
							<div class="entry-actions">
								<button type="button" onclick={() => startEdit(item)} class="btn-edit">Edit</button>
								<button type="button" onclick={() => deleteItem(item)} class="btn-delete">Delete</button>
							</div>
						</div>
					{/if}
				{/each}
			</div>
		{:else}
			<p class="no-entries">No entries yet. Log your first activity above.</p>
		{/if}
		{#if filteredRecent.length > RECENT_PREVIEW_COUNT}
			<button type="button" class="btn btn-secondary show-more" onclick={() => (showAllRecent = !showAllRecent)}>
				{showAllRecent ? 'Show fewer entries' : `Show all ${filteredRecent.length} entries`}
			</button>
		{/if}
	</section>

	<div class="actions">
		<a href="/" class="btn btn-secondary">Home</a>
	</div>
</div>

{#snippet editForm(item: RecentItem)}
	<div class="edit-form">
		<h3>Edit {item.activityLabel}</h3>
		{#if item.kind === 'meters'}
			<div class="amount-row">
				{#if editUnit === 'meters'}
					<input
						class="amount-input"
						type="text"
						inputmode="decimal"
						bind:value={editMeters}
						oninput={handleEditMetersInput}
					/>
				{:else}
					<input
						class="amount-input"
						type="text"
						inputmode="decimal"
						bind:value={editMiles}
						oninput={handleEditMilesInput}
					/>
				{/if}
				<div class="unit-toggle">
					<button type="button" class:active={editUnit === 'meters'} onclick={() => (editUnit = 'meters')}>Meters</button>
					<button type="button" class:active={editUnit === 'miles'} onclick={() => (editUnit = 'miles')}>Miles</button>
				</div>
			</div>
		{:else}
			<div class="form-group">
				<label for="edit-activity-{item.id}">Activity</label>
				<select id="edit-activity-{item.id}" bind:value={editActivity}>
					{#each data.goals as goal}
						<option value={goal.activity}>{activityLabel(goal.activity)}</option>
					{/each}
				</select>
			</div>
			<div class="form-group">
				<label for="edit-reps-{item.id}">Reps</label>
				<input id="edit-reps-{item.id}" class="amount-input" type="text" inputmode="numeric" bind:value={editReps} />
			</div>
		{/if}
		<div class="when-fields">
			<div class="form-group">
				<label for="edit-date-{item.id}">Date</label>
				<input type="date" id="edit-date-{item.id}" bind:value={editDate} />
			</div>
			<div class="form-group">
				<label for="edit-time-{item.id}">Time (Eastern Time)</label>
				<input type="time" id="edit-time-{item.id}" bind:value={editTime} />
			</div>
		</div>
		<div class="edit-actions">
			<button type="button" onclick={() => saveEdit(item)} class="btn btn-primary">Save</button>
			<button type="button" onclick={cancelEdit} class="btn btn-secondary">Cancel</button>
		</div>
	</div>
{/snippet}

<style>
	.container {
		max-width: 900px;
		margin: 0 auto;
		padding: 0.85rem 0.85rem 2rem;
	}

	h1 {
		text-align: center;
		font-size: 1.55rem;
		margin-bottom: 0.25rem;
		color: #002868;
		font-weight: 700;
	}

	.welcome,
	.sport,
	.hint {
		text-align: center;
		margin-bottom: 0.35rem;
	}

	.welcome {
		color: #002868;
		font-weight: 500;
	}

	.sport {
		color: #B22234;
		font-weight: 500;
		font-size: 0.9rem;
		margin-bottom: 0.85rem;
	}

	.hint {
		color: #555;
		font-size: 0.9rem;
		margin: 0 0 1rem;
		text-align: left;
	}

	.hint.center {
		text-align: center;
		margin-bottom: 1rem;
	}

	.notice {
		background: #fff3cd;
		border: 1px solid #ffc107;
		color: #856404;
		padding: 0.85rem 1rem;
		border-radius: 0.5rem;
		margin-bottom: 1rem;
		font-weight: 500;
	}

	.log-card,
	.recent-section,
	.pacing-section {
		background: white;
		padding: 1rem;
		border-radius: 0.75rem;
		box-shadow: 0 4px 12px rgba(0, 40, 104, 0.16);
		margin-bottom: 1rem;
		border: 2px solid #002868;
	}

	.secondary-card {
		border-width: 1px;
	}

	h2 {
		font-size: 1.2rem;
		margin: 0 0 0.85rem;
		color: #002868;
		font-weight: 700;
	}

	.activity-selector {
		display: flex;
		gap: 0.5rem;
		margin-bottom: 0.9rem;
	}

	.activity-selector.segmented .activity-pill {
		flex: 1;
	}

	.activity-selector.pills {
		flex-wrap: wrap;
	}

	.activity-pill,
	.filter-pill,
	.chip,
	.unit-toggle button,
	.when-toggle,
	.btn,
	.btn-edit,
	.btn-delete {
		min-height: 44px;
		font-size: 1rem;
	}

	.activity-pill,
	.filter-pill,
	.chip {
		border: 2px solid #002868;
		background: #f4f7fc;
		color: #002868;
		border-radius: 999px;
		padding: 0.55rem 0.9rem;
		font-weight: 600;
		cursor: pointer;
	}

	.activity-pill.active,
	.filter-pill.active,
	.unit-toggle button.active {
		background: #002868;
		color: white;
	}

	.amount-row {
		display: flex;
		gap: 0.5rem;
		align-items: stretch;
		margin-bottom: 0.5rem;
	}

	.amount-input,
	input,
	select {
		width: 100%;
		min-height: 48px;
		padding: 0.75rem;
		font-size: 16px;
		border: 1px solid #c5d0e6;
		border-radius: 0.6rem;
		box-sizing: border-box;
	}

	.amount-input {
		flex: 1;
		font-size: 1.25rem;
		font-weight: 600;
	}

	.unit-toggle {
		display: flex;
		border: 2px solid #002868;
		border-radius: 0.6rem;
		overflow: hidden;
		flex-shrink: 0;
	}

	.unit-toggle button {
		border: none;
		background: white;
		color: #002868;
		padding: 0 0.75rem;
		font-weight: 600;
		cursor: pointer;
	}

	.chip-row,
	.filter-row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0.35rem 0 0.85rem;
	}

	.when-toggle {
		width: 100%;
		margin: 0.35rem 0 0.85rem;
		border: 1px dashed #8aa0c8;
		background: #f7f9fd;
		color: #002868;
		border-radius: 0.6rem;
		padding: 0.7rem 0.85rem;
		font-weight: 600;
		cursor: pointer;
		text-align: left;
	}

	.when-fields {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.75rem;
		margin-bottom: 0.85rem;
	}

	.form-group {
		margin-bottom: 0.85rem;
	}

	label {
		display: block;
		margin-bottom: 0.4rem;
		font-weight: 500;
		color: #002868;
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		border: 0;
	}

	.conversion-hint {
		margin: 0 0 0.75rem;
		font-size: 0.875rem;
		color: #002868;
		font-style: italic;
	}

	.sport-change-notice {
		background: #fff3cd;
		border: 2px solid #ffc107;
		border-radius: 0.5rem;
		padding: 0.85rem;
	}

	.sport-notice {
		background: #ffc107;
		color: #856404;
		padding: 0.7rem;
		border-radius: 0.5rem;
		margin-bottom: 0.75rem;
		font-weight: 600;
		text-align: center;
	}

	.error,
	.success {
		padding: 0.75rem;
		border-radius: 0.5rem;
		margin-bottom: 0.85rem;
	}

	.error {
		background-color: #ffebee;
		color: #c62828;
	}

	.success {
		background-color: #e8f5e9;
		color: #2e7d32;
	}

	.btn {
		padding: 0.75rem 1.5rem;
		border: none;
		border-radius: 0.6rem;
		cursor: pointer;
		text-decoration: none;
		display: inline-block;
		font-weight: 600;
	}

	.btn-primary {
		background: linear-gradient(135deg, #002868 0%, #1a4a8a 100%);
		color: white;
		width: 100%;
		border: 2px solid #B22234;
	}

	.btn-primary:disabled {
		opacity: 0.7;
		cursor: wait;
	}

	.btn-secondary {
		background: linear-gradient(135deg, #B22234 0%, #d32f2f 100%);
		color: white;
		border: 2px solid #002868;
	}

	.stats {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.75rem;
	}

	.pacing-details {
		border: 1px solid #e0e8f5;
		border-radius: 0.6rem;
		padding: 0.35rem 0.5rem 0.5rem;
		background: #f8fbff;
	}

	.pacing-details summary {
		min-height: 44px;
		display: flex;
		align-items: center;
		font-weight: 700;
		color: #002868;
		cursor: pointer;
	}

	.pacing-details :global(.pacing-card) {
		box-shadow: none;
		border: none;
		padding: 0.5rem 0.25rem 0.25rem;
		background: transparent;
	}

	.pacing-details :global(.pacing-title) {
		display: none;
	}

	.table-container {
		display: none;
		overflow-x: auto;
	}

	.card-container {
		display: block;
	}

	.entry-card {
		background: #f9f9f9;
		border: 1px solid #e0e8f5;
		border-radius: 0.6rem;
		padding: 0.7rem 0.8rem;
		margin-bottom: 0.55rem;
	}

	.entry-card-header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 0.75rem;
		margin-bottom: 0.45rem;
	}

	.entry-date {
		font-size: 1rem;
		font-weight: 600;
		color: #002868;
	}

	.entry-time {
		font-size: 0.875rem;
		color: #666;
	}

	.entry-amount {
		text-align: right;
	}

	.entry-meters {
		font-size: 1.125rem;
		font-weight: 700;
		color: #002868;
		margin-top: 0.25rem;
	}

	.activity-tag {
		display: inline-block;
		background: #e8eef8;
		color: #002868;
		border-radius: 999px;
		padding: 0.15rem 0.55rem;
		font-size: 0.8rem;
		font-weight: 700;
	}

	.entry-actions,
	.actions-cell,
	.edit-actions {
		display: flex;
		gap: 0.5rem;
	}

	.btn-edit,
	.btn-delete {
		padding: 0.45rem 0.9rem;
		border: none;
		border-radius: 0.4rem;
		cursor: pointer;
		font-weight: 600;
		flex: 1;
	}

	.show-more {
		width: 100%;
		margin-top: 0.5rem;
	}

	.btn-edit {
		background-color: #002868;
		color: white;
	}

	.btn-delete {
		background-color: #B22234;
		color: white;
	}

	table {
		width: 100%;
		border-collapse: collapse;
	}

	thead {
		background: linear-gradient(90deg, #002868 0%, #1a4a8a 100%);
	}

	th {
		padding: 0.75rem;
		text-align: left;
		font-weight: 600;
		color: #ffffff;
		border-bottom: 2px solid #B22234;
	}

	td {
		padding: 0.75rem;
		border-bottom: 1px solid #e0e8f5;
	}

	.no-entries {
		text-align: center;
		color: #002868;
		padding: 1.25rem 0.5rem;
	}

	.edit-form h3 {
		margin: 0 0 0.85rem;
		color: #002868;
	}

	.edit-actions .btn {
		width: auto;
		flex: 1;
	}

	.actions {
		display: flex;
		justify-content: center;
	}

	@media (min-width: 768px) {
		.container {
			padding: 2rem;
		}

		h1 {
			font-size: 2.2rem;
		}

		.log-card,
		.recent-section,
		.pacing-section {
			padding: 1.5rem;
			margin-bottom: 1.5rem;
		}

		.when-fields {
			grid-template-columns: 1fr 1fr;
		}

		.stats {
			grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
		}

		.table-container {
			display: block;
		}

		.card-container {
			display: none;
		}

		.btn-edit,
		.btn-delete {
			flex: none;
		}
	}

	:global([data-theme='dark']) h1,
	:global([data-theme='dark']) .welcome,
	:global([data-theme='dark']) h2,
	:global([data-theme='dark']) label,
	:global([data-theme='dark']) .entry-date,
	:global([data-theme='dark']) .entry-meters,
	:global([data-theme='dark']) .pacing-details summary,
	:global([data-theme='dark']) .edit-form h3,
	:global([data-theme='dark']) .no-entries {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .sport,
	:global([data-theme='dark']) .hint {
		color: #ffb3b3;
	}

	:global([data-theme='dark']) .hint {
		color: #a8b8d8;
	}

	:global([data-theme='dark']) .notice,
	:global([data-theme='dark']) .sport-change-notice {
		background: #3a2a1a;
		border-color: #ffc107;
		color: #ffe8a3;
	}

	:global([data-theme='dark']) .log-card,
	:global([data-theme='dark']) .recent-section,
	:global([data-theme='dark']) .pacing-section,
	:global([data-theme='dark']) .pacing-details {
		background: #1e2749;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .activity-pill,
	:global([data-theme='dark']) .filter-pill,
	:global([data-theme='dark']) .chip,
	:global([data-theme='dark']) .when-toggle,
	:global([data-theme='dark']) .unit-toggle button {
		background: #2a3a5a;
		color: #e0e8f5;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .activity-pill.active,
	:global([data-theme='dark']) .filter-pill.active,
	:global([data-theme='dark']) .unit-toggle button.active {
		background: #4a6cb3;
		color: white;
	}

	:global([data-theme='dark']) .unit-toggle {
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) input,
	:global([data-theme='dark']) select,
	:global([data-theme='dark']) .amount-input {
		background-color: #2a3a5a;
		border-color: #4a5d8a;
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .conversion-hint,
	:global([data-theme='dark']) .entry-time {
		color: #a0b4d0;
	}

	:global([data-theme='dark']) .entry-card,
	:global([data-theme='dark']) .activity-tag {
		background: #2a3a5a;
		border-color: #4a5d8a;
		color: #e0e8f5;
	}

	:global([data-theme='dark']) td {
		border-bottom-color: #2a3a5a;
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .sport-notice {
		background: #ffc107;
		color: #000;
	}
</style>
