const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string | null {
	const normalized = email.trim().toLowerCase();
	if (normalized.length > 254 || !EMAIL_PATTERN.test(normalized)) {
		return null;
	}
	return normalized;
}
