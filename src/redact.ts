/**
 * Helpers for keeping credentials out of log output.
 */

/** Replacement value used for redacted entries. */
export const REDACTED = '[REDACTED]';

/**
 * Key names whose values are always redacted, compared case-insensitively
 * after removing `-` and `_` (so `api_key`, `API-KEY` and `apiKey` all match).
 */
const EXACT_KEYS = new Set([
	'key',
	'auth',
	'pwd',
	'passphrase',
	'credential',
	'credentials',
	'setcookie',
]);

/**
 * Suffixes that mark a key as secret, compared the same way as `EXACT_KEYS`
 * (so `openaiApiKey`, `clientSecret` and `accessToken` all match).
 */
const KEY_SUFFIXES = [
	'apikey',
	'token',
	'password',
	'passwd',
	'secret',
	'authorization',
	'cookie',
	'privatekey',
];

/** Values nested deeper than this are replaced instead of being copied. */
const MAX_DEPTH = 32;
const TRUNCATED = '[Truncated]';

/** Additional key names (exact, case-insensitive) or patterns to redact. */
export type RedactKey = string | RegExp;

/**
 * Returns true if values stored under `key` should be hidden from logs.
 */
export function isSecretKey(key: string, extraKeys: RedactKey[] = []): boolean {
	const normalized = key.toLowerCase().replace(/[-_]/g, '');
	if (EXACT_KEYS.has(normalized) || KEY_SUFFIXES.some((s) => normalized.endsWith(s))) {
		return true;
	}
	return extraKeys.some((k) =>
		typeof k === 'string' ? k.toLowerCase() === key.toLowerCase() : testPattern(k, key)
	);
}

function testPattern(pattern: RegExp, key: string): boolean {
	// Reset lastIndex so global/sticky patterns give the same answer every time.
	pattern.lastIndex = 0;
	return pattern.test(key);
}

function isOpaque(value: object): boolean {
	return (
		value instanceof Date ||
		value instanceof RegExp ||
		value instanceof Promise ||
		value instanceof WeakMap ||
		value instanceof WeakSet ||
		value instanceof ArrayBuffer ||
		ArrayBuffer.isView(value)
	);
}

/**
 * Returns a copy of `value` in which the values of secret-looking keys
 * (`apiKey`, `api_key`, `key`, `token`, `password`, `secret`, `authorization`,
 * `cookie`, ... compared case-insensitively) are replaced with `'[REDACTED]'`.
 *
 * Nested objects, arrays, Maps, Sets and Error objects are walked; circular
 * references are preserved in the copy. The input is never modified.
 * `undefined` and `null` values are left as they are so that a missing
 * setting is still visible.
 *
 * @param value Any value, typically log metadata or a configuration object.
 * @param extraKeys Additional key names or patterns to redact.
 */
export function redact<T>(value: T, extraKeys: RedactKey[] = []): T {
	return redactValue(value, extraKeys, new WeakMap(), 0) as T;
}

function redactValue(
	value: unknown,
	extraKeys: RedactKey[],
	seen: WeakMap<object, unknown>,
	depth: number
): unknown {
	if (value === null || typeof value !== 'object') {
		return value;
	}
	if (seen.has(value)) {
		return seen.get(value);
	}
	if (isOpaque(value)) {
		return value;
	}
	if (depth >= MAX_DEPTH) {
		return TRUNCATED;
	}

	const next = (v: unknown) => redactValue(v, extraKeys, seen, depth + 1);
	const forKey = (key: unknown, v: unknown) =>
		typeof key === 'string' && v !== undefined && v !== null && isSecretKey(key, extraKeys)
			? REDACTED
			: next(v);

	if (Array.isArray(value)) {
		const out: unknown[] = [];
		seen.set(value, out);
		for (let i = 0; i < value.length; i++) {
			out[i] = next(value[i]);
		}
		return out;
	}

	if (value instanceof Map) {
		const out = new Map();
		seen.set(value, out);
		for (const [k, v] of value) {
			out.set(k, forKey(k, v));
		}
		return out;
	}

	if (value instanceof Set) {
		const out = new Set();
		seen.set(value, out);
		for (const v of value) {
			out.add(next(v));
		}
		return out;
	}

	// Plain objects, class instances and errors: copy own properties onto an
	// object with the same prototype so the logged shape and type name match.
	const out = Object.create(Object.getPrototypeOf(value));
	seen.set(value, out);
	for (const key of Reflect.ownKeys(value)) {
		const descriptor = Object.getOwnPropertyDescriptor(value, key);
		if (!descriptor) continue;
		if ('value' in descriptor) {
			descriptor.value = forKey(key, descriptor.value);
		} else if (key === 'stack' && value instanceof Error) {
			// V8 exposes `stack` as an accessor that only works on the original error.
			Object.defineProperty(out, key, {
				value: value.stack,
				enumerable: descriptor.enumerable,
				writable: true,
				configurable: true,
			});
			continue;
		} else if (typeof key === 'string' && isSecretKey(key, extraKeys)) {
			Object.defineProperty(out, key, {
				value: REDACTED,
				enumerable: descriptor.enumerable,
				writable: true,
				configurable: true,
			});
			continue;
		}
		descriptor.configurable = true;
		Object.defineProperty(out, key, descriptor);
	}
	return out;
}

/**
 * Escapes carriage returns and line feeds so that a logged value always stays
 * on a single line.
 */
export function escapeLineBreaks(text: string): string {
	return text.replace(/\r/g, '\\r').replace(/\n/g, '\\n');
}
