import { describe, expect, it, vi } from 'vitest';
import {
	APIError,
	AuthenticationError,
	ConfigurationError,
	NetworkError,
	ToolkitError,
} from '../src';

async function loadSecondCopy(): Promise<typeof import('../src/error')> {
	vi.resetModules();
	const copy = await import('../src/error');
	vi.resetModules();
	return copy;
}

describe('ToolkitError', () => {
	it('keeps names, codes and normal instanceof behaviour', () => {
		const err = new ConfigurationError('bad', { field: 'x' });
		expect(err.name).toBe('ConfigurationError');
		expect(err.code).toBe(400);
		expect(err.details).toEqual({ field: 'x' });
		expect(err).toBeInstanceOf(Error);
		expect(err instanceof ToolkitError).toBe(true);
		expect(err instanceof ConfigurationError).toBe(true);
		expect(err instanceof APIError).toBe(false);
		expect(new APIError('x', 429).code).toBe(429);
		expect(new NetworkError('x').code).toBe(503);
		expect(new AuthenticationError('x').code).toBe(401);
		expect(new Error('plain') instanceof ToolkitError).toBe(false);
		expect((null as any) instanceof ToolkitError).toBe(false);
		expect(({ code: 500 } as unknown) instanceof ToolkitError).toBe(false);
	});

	it('recognises errors from another loaded copy of the package', async () => {
		const other = await loadSecondCopy();
		expect(other.ToolkitError).not.toBe(ToolkitError);

		const apiErr = new other.APIError('upstream', 502);
		expect(apiErr instanceof ToolkitError).toBe(true);
		expect(apiErr instanceof APIError).toBe(true);
		expect(apiErr instanceof ConfigurationError).toBe(false);

		const local = new NetworkError('down');
		expect(local instanceof other.ToolkitError).toBe(true);
		expect(local instanceof other.NetworkError).toBe(true);
		expect(local instanceof other.APIError).toBe(false);
	});

	it('leaves user-defined subclasses with normal instanceof behaviour', async () => {
		class MyError extends ToolkitError {}
		const other = await loadSecondCopy();
		class OtherMyError extends other.ToolkitError {}
		const mine = new MyError('m');
		expect(mine.name).toBe('MyError');
		expect(mine instanceof MyError).toBe(true);
		expect(mine instanceof other.ToolkitError).toBe(true);
		expect(new OtherMyError('o') instanceof MyError).toBe(false);
		expect(new ToolkitError('t') instanceof MyError).toBe(false);
	});
});
