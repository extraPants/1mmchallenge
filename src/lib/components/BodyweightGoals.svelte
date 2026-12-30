<script lang="ts">
	import { untrack } from 'svelte';
	import {
		BODYWEIGHT_ACTIVITIES,
		BODYWEIGHT_ACTIVITY_INFO,
		BUNDLE_ACTIVITIES,
		BUNDLE_RECOMMENDED_TARGETS,
		annualTargetForTier,
		formatBundleCommitmentPreview,
		formatCustomDailyPreview,
		formatTierOption,
		type BodyweightActivity,
		type BodyweightTier,
		type BundleTargets
	} from '$lib/bodyweight';

	type GoalState = {
		activity: BodyweightActivity;
		optedIn: boolean;
		tier: BodyweightTier;
		annualTarget: string;
	};

	let {
		year,
		goals,
		bundleCommitment = null
	}: {
		year: number;
		goals: Array<{ activity: BodyweightActivity; tier: BodyweightTier; annual_target: number }>;
		bundleCommitment?: BundleTargets | null;
	} = $props();

	function recommendedTargets(): Record<keyof BundleTargets, string> {
		return {
			pullups: String(bundleCommitment?.pullups ?? BUNDLE_RECOMMENDED_TARGETS.pullups),
			pushups: String(bundleCommitment?.pushups ?? BUNDLE_RECOMMENDED_TARGETS.pushups),
			squats: String(bundleCommitment?.squats ?? BUNDLE_RECOMMENDED_TARGETS.squats)
		};
	}

	function initialState(): GoalState[] {
		return BODYWEIGHT_ACTIVITIES.map((activity) => {
			const existing = goals.find((goal) => goal.activity === activity);
			return {
				activity,
				optedIn: Boolean(existing),
				tier: existing?.tier ?? 'starter',
				annualTarget: existing ? String(existing.annual_target) : String(annualTargetForTier(activity, 'starter', year))
			};
		});
	}

	let rows = $state<GoalState[]>(initialState());
	let bundleOptedIn = $state(untrack(() => Boolean(bundleCommitment)));
	let bundleTargets = $state(untrack(() => recommendedTargets()));
	let error = $state('');
	let success = $state('');
	let saving = $state(false);
	let confirming = $state(false);
	let pendingResets = $state<string[]>([]);

	const bundlePreview = $derived(
		formatBundleCommitmentPreview(year, {
			pullups: Math.round(Number(bundleTargets.pullups)) || 0,
			pushups: Math.round(Number(bundleTargets.pushups)) || 0,
			squats: Math.round(Number(bundleTargets.squats)) || 0
		})
	);

	function applyBundleTargets() {
		for (const activity of BUNDLE_ACTIVITIES) {
			const row = rows.find((item) => item.activity === activity);
			if (!row) continue;
			row.optedIn = true;
			row.tier = 'custom';
			row.annualTarget = bundleTargets[activity];
		}
	}

	function toggleBundle(checked: boolean) {
		bundleOptedIn = checked;
		if (checked) {
			if (!bundleCommitment) {
				bundleTargets = {
					pullups: String(BUNDLE_RECOMMENDED_TARGETS.pullups),
					pushups: String(BUNDLE_RECOMMENDED_TARGETS.pushups),
					squats: String(BUNDLE_RECOMMENDED_TARGETS.squats)
				};
			}
			applyBundleTargets();
		}
	}

	function onBundleTargetInput(activity: keyof BundleTargets, value: string) {
		bundleTargets[activity] = value;
		const row = rows.find((item) => item.activity === activity);
		if (row) {
			row.optedIn = true;
			row.tier = 'custom';
			row.annualTarget = value;
		}
	}

	function onActivityToggle(row: GoalState) {
		if (bundleOptedIn && BUNDLE_ACTIVITIES.includes(row.activity as (typeof BUNDLE_ACTIVITIES)[number]) && !row.optedIn) {
			bundleOptedIn = false;
		}
	}

	function changedCommitments(): string[] {
		const changed: string[] = [];
		for (const existing of goals) {
			const row = rows.find((item) => item.activity === existing.activity);
			const nextTarget =
				row?.tier === 'custom'
					? Math.round(Number(row.annualTarget))
					: row && row.tier === existing.tier
						? existing.annual_target
						: row
							? annualTargetForTier(row.activity, row.tier, year)
							: 0;
			if (!row?.optedIn || row.tier !== existing.tier || nextTarget !== existing.annual_target) {
				changed.push(BODYWEIGHT_ACTIVITY_INFO[existing.activity].label);
			}
		}
		const nextTargets = {
			pullups: Math.round(Number(bundleTargets.pullups)),
			pushups: Math.round(Number(bundleTargets.pushups)),
			squats: Math.round(Number(bundleTargets.squats))
		};
		if (
			bundleCommitment &&
			(!bundleOptedIn ||
				bundleCommitment.pullups !== nextTargets.pullups ||
				bundleCommitment.pushups !== nextTargets.pushups ||
				bundleCommitment.squats !== nextTargets.squats)
		) {
			changed.unshift('5/10/15 Bundle');
		}
		return changed;
	}

	function onTierChange(row: GoalState) {
		if (row.tier !== 'custom') {
			row.annualTarget = String(annualTargetForTier(row.activity, row.tier, year));
		}
		if (bundleOptedIn && BUNDLE_ACTIVITIES.includes(row.activity as (typeof BUNDLE_ACTIVITIES)[number])) {
			bundleOptedIn = false;
		}
	}

	function requestSave() {
		const changed = changedCommitments();
		if (changed.length > 0) {
			pendingResets = changed;
			confirming = true;
			return;
		}
		void save(false);
	}

	async function save(confirmChanges: boolean) {
		saving = true;
		error = '';
		success = '';
		try {
			const res = await fetch('/api/bodyweight/goals', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					year,
					confirmChanges,
					bundleOptedIn,
					bundleTargets: {
						pullups: Number(bundleTargets.pullups),
						pushups: Number(bundleTargets.pushups),
						squats: Number(bundleTargets.squats)
					},
					goals: rows.map((row) => ({
						activity: row.activity,
						optedIn: row.optedIn,
						tier: row.tier,
						annualTarget: Number(row.annualTarget)
					}))
				})
			});
			const result = await res.json();
			if (res.status === 409 && result.needsConfirmation) {
				pendingResets = changedCommitments();
				confirming = true;
				return;
			}
			if (!res.ok) {
				error = result.error || 'Failed to save challenges';
				return;
			}
			success = 'Bodyweight challenges saved.';
			confirming = false;
			setTimeout(() => window.location.reload(), 800);
		} catch {
			error = 'An error occurred. Please try again.';
		} finally {
			saving = false;
		}
	}
</script>

<div class="goals">
	<p class="hint">
		Optional add-ons for {year}. The 1 million meter sport stays the main challenge. Preset annual
		targets are fixed, and the daily reps shown are annual target divided by the days in {year}.
	</p>

	<div class="goal-row bundle-row">
		<label class="opt-in">
			<input
				type="checkbox"
				checked={bundleOptedIn}
				onchange={(event) => toggleBundle((event.currentTarget as HTMLInputElement).checked)}
			/>
			<span>5/10/15 Bundle</span>
		</label>
		<p class="bundle-copy">
			One set is 5 pull-ups, 10 push-ups, and 15 body squats. The recommended annual goal is
			12,000 pull-ups, 24,000 push-ups, and 36,000 body squats.
		</p>
		{#if bundleOptedIn}
			<p class="daily-preview">{bundlePreview}</p>
			<div class="bundle-targets">
				<label>
					Pull-ups
					<input
						type="number"
						min="1"
						step="1"
						inputmode="numeric"
						value={bundleTargets.pullups}
						oninput={(event) => onBundleTargetInput('pullups', (event.currentTarget as HTMLInputElement).value)}
					/>
				</label>
				<label>
					Push-ups
					<input
						type="number"
						min="1"
						step="1"
						inputmode="numeric"
						value={bundleTargets.pushups}
						oninput={(event) => onBundleTargetInput('pushups', (event.currentTarget as HTMLInputElement).value)}
					/>
				</label>
				<label>
					Body squats
					<input
						type="number"
						min="1"
						step="1"
						inputmode="numeric"
						value={bundleTargets.squats}
						oninput={(event) => onBundleTargetInput('squats', (event.currentTarget as HTMLInputElement).value)}
					/>
				</label>
			</div>
		{/if}
	</div>

	{#each rows as row}
		<div class="goal-row">
			<label class="opt-in">
				<input type="checkbox" bind:checked={row.optedIn} onchange={() => onActivityToggle(row)} />
				<span>{BODYWEIGHT_ACTIVITY_INFO[row.activity].label}</span>
			</label>
			{#if row.optedIn && !(bundleOptedIn && (row.activity === 'pullups' || row.activity === 'pushups' || row.activity === 'squats'))}
				<select bind:value={row.tier} onchange={() => onTierChange(row)}>
					<option value="starter">
						Starter · {formatTierOption(row.activity, 'starter', year)}
					</option>
					<option value="standard">
						Standard · {formatTierOption(row.activity, 'standard', year)}
					</option>
					<option value="stretch">
						Stretch · {formatTierOption(row.activity, 'stretch', year)}
					</option>
					<option value="custom">Custom annual target</option>
				</select>
				{#if row.tier === 'custom'}
					<input
						type="number"
						min="1"
						step="1"
						inputmode="numeric"
						bind:value={row.annualTarget}
						placeholder="Annual reps"
					/>
					{#if formatCustomDailyPreview(Number(row.annualTarget), year)}
						<p class="daily-preview">{formatCustomDailyPreview(Number(row.annualTarget), year)}</p>
					{/if}
				{/if}
			{/if}
		</div>
	{/each}
	{#if error}<div class="error">{error}</div>{/if}
	{#if success}<div class="success">{success}</div>{/if}
	{#if confirming}
		<div class="confirm-dialog">
			<p class="confirm-message">
				Changing or leaving {pendingResets.join(', ')} will delete this year's logged reps for
				{pendingResets.length === 1 ? 'that commitment' : 'those commitments'} when the annual goal
				changes or an activity is dropped.
			</p>
			<p class="confirm-warning">This cannot be undone.</p>
			<div class="confirm-buttons">
				<button type="button" class="btn btn-danger" onclick={() => save(true)} disabled={saving}>
					{saving ? 'Updating...' : 'Yes, change challenge'}
				</button>
				<button
					type="button"
					class="btn btn-secondary"
					onclick={() => {
						confirming = false;
						pendingResets = [];
					}}
					disabled={saving}
				>
					Cancel
				</button>
			</div>
		</div>
	{:else}
		<button type="button" class="btn" onclick={requestSave} disabled={saving}>
			{saving ? 'Saving...' : 'Save bodyweight challenges'}
		</button>
	{/if}
</div>

<style>
	.hint {
		color: #666;
		margin-bottom: 1rem;
		font-size: 0.95rem;
	}

	.daily-preview,
	.bundle-copy {
		margin: 0;
		font-size: 0.85rem;
		font-weight: 600;
		color: #002868;
	}

	.bundle-copy {
		font-weight: 500;
	}

	.goal-row {
		display: grid;
		gap: 0.6rem;
		padding: 0.85rem 0;
		border-bottom: 1px solid #e0e8f5;
	}

	.bundle-targets {
		display: grid;
		gap: 0.55rem;
	}

	.bundle-targets label {
		display: grid;
		gap: 0.3rem;
		font-weight: 600;
		color: #002868;
		font-size: 0.9rem;
	}

	.opt-in {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-weight: 600;
		color: #002868;
	}

	.opt-in input {
		width: auto;
	}

	select,
	input[type='number'] {
		width: 100%;
		padding: 0.7rem;
		border: 1px solid #ddd;
		border-radius: 0.5rem;
		font-size: 1rem;
	}

	.btn {
		margin-top: 1rem;
		width: 100%;
		padding: 0.75rem 1.5rem;
		border: 2px solid #B22234;
		border-radius: 0.5rem;
		background: linear-gradient(135deg, #002868 0%, #1a4a8a 100%);
		color: white;
		font-weight: 600;
		cursor: pointer;
	}

	.btn:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.confirm-dialog {
		margin-top: 1rem;
		padding: 1rem;
		border: 2px solid #002868;
		border-radius: 0.5rem;
		background: #f8f9fa;
	}

	.confirm-message {
		color: #002868;
		font-weight: 500;
		margin-bottom: 0.75rem;
	}

	.confirm-warning {
		color: #B22234;
		font-weight: 600;
		margin-bottom: 0.75rem;
	}

	.confirm-buttons {
		display: flex;
		gap: 0.75rem;
		flex-wrap: wrap;
	}

	.btn-danger,
	.btn-secondary {
		width: auto;
		border: none;
	}

	.btn-danger {
		background: #B22234;
	}

	.btn-secondary {
		background: #6c757d;
	}

	.error {
		background: #ffebee;
		color: #c62828;
		padding: 0.75rem;
		border-radius: 0.5rem;
		margin-top: 1rem;
	}

	.success {
		background: #e8f5e9;
		color: #2e7d32;
		padding: 0.75rem;
		border-radius: 0.5rem;
		margin-top: 1rem;
	}

	:global([data-theme='dark']) .hint,
	:global([data-theme='dark']) .opt-in,
	:global([data-theme='dark']) .daily-preview,
	:global([data-theme='dark']) .bundle-copy,
	:global([data-theme='dark']) .bundle-targets label {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .goal-row {
		border-bottom-color: #2a3a5a;
	}

	:global([data-theme='dark']) select,
	:global([data-theme='dark']) input[type='number'] {
		background: #2a3a5a;
		border-color: #4a5d8a;
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .confirm-dialog {
		background: #1a2a3a;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .confirm-message {
		color: #e0e8f5;
	}
</style>
