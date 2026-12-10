import { afterEach, describe, expect, it, vi } from 'vitest';
import { format } from 'node:util';
import { ConsoleLogger, REDACTED } from '../src';

function capture(method: 'debug' | 'info' | 'warn' | 'error') {
	const lines: string[] = [];
	const args: unknown[][] = [];
	vi.spyOn(console, method).mockImplementation((...a: unknown[]) => {
		args.push(a);
		lines.push(format(...a));
	});
	return { lines, args };
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('ConsoleLogger', () => {
	it('keeps the existing output format', () => {
		const { lines } = capture('info');
		new ConsoleLogger('Mod').info('hello', { a: 1 });
		new ConsoleLogger('Mod').info('no metadata');
		expect(lines).toEqual(['[Mod] INFO: hello { a: 1 }', '[Mod] INFO: no metadata ']);
	});

	it('still logs at debug level by default', () => {
		const { lines } = capture('debug');
		new ConsoleLogger('Mod').debug('details');
		expect(lines).toEqual(['[Mod] DEBUG: details ']);
	});

	it('redacts secret-looking metadata keys at every level', () => {
		const logger = new ConsoleLogger('Mod');
		for (const level of ['debug', 'info', 'warn', 'error'] as const) {
			const { args, lines } = capture(level);
			const config = { qdrantConfig: { url: 'u', apiKey: 'qdrant-value' }, token: 'tok' };
			logger[level]('config', config);
			expect(args[0][2]).toEqual({ qdrantConfig: { url: 'u', apiKey: REDACTED }, token: REDACTED });
			expect(lines[0]).not.toContain('qdrant-value');
			expect(lines[0]).not.toContain('tok\'');
			expect(config.qdrantConfig.apiKey).toBe('qdrant-value');
		}
	});

	it('applies extra redaction keys from options', () => {
		const { args } = capture('info');
		new ConsoleLogger('Mod', { redactKeys: ['courseCode'] }).info('m', { courseCode: 'X', other: 1 });
		expect(args[0][2]).toEqual({ courseCode: REDACTED, other: 1 });
	});

	it('escapes line breaks so one call produces one line', () => {
		const { lines } = capture('info');
		new ConsoleLogger('Mod').info('user query: hi\n[app] ERROR: second\r\nthird');
		expect(lines).toHaveLength(1);
		expect(lines[0]).toBe('[Mod] INFO: user query: hi\\n[app] ERROR: second\\r\\nthird ');
		expect(lines[0]).not.toMatch(/[\r\n]/);
	});

	it('escapes line breaks in string metadata', () => {
		const { lines } = capture('warn');
		new ConsoleLogger('Mod').warn('m', 'a\nb' as any);
		expect(lines[0]).toBe('[Mod] WARN: m a\\nb');
	});

	it('does not treat % sequences in messages as format specifiers', () => {
		const { lines } = capture('error');
		new ConsoleLogger('Mod').error('100%s done %o', { ok: true });
		expect(lines[0]).toBe('[Mod] ERROR: 100%s done %o { ok: true }');
	});
});
