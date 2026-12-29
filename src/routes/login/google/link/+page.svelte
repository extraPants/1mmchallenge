<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let loading = $state(false);
</script>

<div class="container">
	<h1>Confirm your password</h1>
	<p class="subtitle">
		A password account already exists for {data.email}. Enter that password to connect Google sign-in.
	</p>

	<form
		method="POST"
		use:enhance={() => {
			loading = true;
			return async ({ update }) => {
				loading = false;
				await update();
			};
		}}
	>
		<div class="form-group">
			<label for="password">Existing password</label>
			<input
				type="password"
				id="password"
				name="password"
				autocomplete="current-password"
				required
				placeholder="Enter your password"
			/>
		</div>

		{#if form?.error}
			<div class="error">{form.error}</div>
		{/if}

		<button type="submit" class="btn btn-primary" disabled={loading}>
			{loading ? 'Connecting...' : 'Connect Google and sign in'}
		</button>
	</form>

	<p class="link">
		<a href="/login">Back to log in</a>
	</p>
</div>

<style>
	.container {
		max-width: 500px;
		margin: 0 auto;
		padding: 1rem;
	}

	h1 {
		text-align: center;
		font-size: 2rem;
		margin-bottom: 0.5rem;
		color: #002868;
		font-weight: 700;
	}

	.subtitle {
		text-align: center;
		color: #B22234;
		margin-bottom: 1.5rem;
		font-weight: 500;
	}

	.form-group {
		margin-bottom: 1.5rem;
	}

	label {
		display: block;
		margin-bottom: 0.5rem;
		font-weight: 500;
		color: #002868;
	}

	input {
		width: 100%;
		padding: 0.75rem;
		font-size: 1rem;
		border: 1px solid #ddd;
		border-radius: 0.5rem;
		box-sizing: border-box;
	}

	.error {
		background-color: #ffebee;
		color: #c62828;
		padding: 0.75rem;
		border-radius: 0.5rem;
		margin-bottom: 1rem;
	}

	.btn {
		width: 100%;
		padding: 0.75rem;
		font-size: 1rem;
		border: none;
		border-radius: 0.5rem;
		cursor: pointer;
	}

	.btn-primary {
		background: linear-gradient(135deg, #002868 0%, #1a4a8a 100%);
		color: white;
		border: 2px solid #B22234;
		font-weight: 600;
	}

	.btn-primary:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.link {
		text-align: center;
		margin-top: 1rem;
	}

	.link a {
		color: #002868;
		text-decoration: none;
		font-weight: 500;
	}

	@media (min-width: 768px) {
		.container {
			padding: 2rem;
		}

		h1 {
			font-size: 2.5rem;
		}
	}

	:global([data-theme='dark']) h1,
	:global([data-theme='dark']) label {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .subtitle {
		color: #ff6b6b;
	}

	:global([data-theme='dark']) input {
		background-color: #2a3a5a;
		border-color: #4a5d8a;
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .link a {
		color: #a0b4d0;
	}
</style>
