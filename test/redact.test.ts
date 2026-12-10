import { describe, expect, it } from 'vitest';
import { redact, REDACTED, isSecretKey } from '../src';

describe('redact', () => {
	it('replaces values of secret-looking keys, case-insensitively', () => {
		const input = {
			apiKey: 'a',
			api_key: 'b',
			API_KEY: 'c',
			'x-api-key': 'd',
			key: 'e',
			token: 'f',
			accessToken: 'g',
			password: 'h',
			clientSecret: 'i',
			Authorization: 'Bearer j',
			cookie: 'k',
			'set-cookie': ['l'],
			url: 'http://localhost:6333',
			collectionName: 'docs',
			maxTokens: 100,
		};
		expect(redact(input)).toEqual({
			apiKey: REDACTED,
			api_key: REDACTED,
			API_KEY: REDACTED,
			'x-api-key': REDACTED,
			key: REDACTED,
			token: REDACTED,
			accessToken: REDACTED,
			password: REDACTED,
			clientSecret: REDACTED,
			Authorization: REDACTED,
			cookie: REDACTED,
			'set-cookie': REDACTED,
			url: 'http://localhost:6333',
			collectionName: 'docs',
			maxTokens: 100,
		});
	});

	it('walks nested objects and arrays without modifying the input', () => {
		const input = {
			qdrantConfig: { url: 'u', apiKey: 'q-key' },
			embeddingsConfig: { llmConfig: { apiKey: 'llm-key', model: 'm' } },
			providers: [{ name: 'p', token: 't' }],
		};
		const out = redact(input);
		expect(out.qdrantConfig).toEqual({ url: 'u', apiKey: REDACTED });
		expect(out.embeddingsConfig.llmConfig).toEqual({ apiKey: REDACTED, model: 'm' });
		expect(out.providers).toEqual([{ name: 'p', token: REDACTED }]);
		expect(input.qdrantConfig.apiKey).toBe('q-key');
		expect(input.providers[0].token).toBe('t');
	});

	it('handles circular references', () => {
		const input: Record<string, any> = { password: 'p', child: {} };
		input.self = input;
		input.child.parent = input;
		const out = redact(input);
		expect(out.password).toBe(REDACTED);
		expect(out.self).toBe(out);
		expect(out.child.parent).toBe(out);
		expect(input.password).toBe('p');
	});

	it('leaves undefined and null values visible', () => {
		expect(redact({ apiKey: undefined, token: null })).toEqual({ apiKey: undefined, token: null });
	});

	it('redacts inside Maps, Sets and Error objects and keeps the error type', () => {
		const err = Object.assign(new Error('boom'), {
			config: { headers: { Authorization: 'Bearer secret-value' } },
		});
		const out = redact({
			headers: new Map([['authorization', 'x'], ['accept', 'json']]),
			items: new Set([{ secret: 's' }]),
			error: err,
		});
		expect(out.headers.get('authorization')).toBe(REDACTED);
		expect(out.headers.get('accept')).toBe('json');
		expect([...out.items][0]).toEqual({ secret: REDACTED });
		expect(out.error).toBeInstanceOf(Error);
		expect(out.error.message).toBe('boom');
		expect(out.error.stack).toBe(err.stack);
		expect((out.error as any).config.headers.Authorization).toBe(REDACTED);
		expect(err.config.headers.Authorization).toBe('Bearer secret-value');
	});

	it('accepts extra key names and patterns', () => {
		expect(redact({ ltiSigningValue: 'x', other: 'y', sessionId: 'z' }, ['LTISIGNINGVALUE', /^session/i])).toEqual({
			ltiSigningValue: REDACTED,
			other: 'y',
			sessionId: REDACTED,
		});
	});

	it('returns primitives unchanged', () => {
		expect(redact('text')).toBe('text');
		expect(redact(42)).toBe(42);
		expect(redact(undefined)).toBeUndefined();
	});

	it('exposes the key check', () => {
		expect(isSecretKey('openaiApiKey')).toBe(true);
		expect(isSecretKey('model')).toBe(false);
	});
});
