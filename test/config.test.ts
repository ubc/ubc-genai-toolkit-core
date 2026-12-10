import { describe, expect, it } from 'vitest';
import { ConsoleLogger, mergeWithDefaults, ModuleConfig, NoopLogger } from '../src';

interface TestConfig extends ModuleConfig {
	name?: string;
	options?: { size: number; tags: string[] };
}

describe('mergeWithDefaults', () => {
	it('fills in the base defaults', () => {
		const merged = mergeWithDefaults<TestConfig>();
		expect(merged.logger).toBeInstanceOf(NoopLogger);
		expect(merged.debug).toBe(false);
	});

	it('lets provided values override defaults', () => {
		const logger = new ConsoleLogger('x');
		const merged = mergeWithDefaults<TestConfig>({ logger, debug: true, name: 'a' }, { name: 'b' });
		expect(merged.logger).toBe(logger);
		expect(merged.debug).toBe(true);
		expect(merged.name).toBe('a');
	});

	it('does not let explicit undefined replace a default', () => {
		const merged = mergeWithDefaults<TestConfig>(
			{ logger: undefined, debug: undefined, name: undefined },
			{ name: 'default-name' }
		);
		expect(merged.logger).toBeInstanceOf(NoopLogger);
		expect(merged.debug).toBe(false);
		expect(merged.name).toBe('default-name');
	});

	it('keeps explicit null and false values', () => {
		const merged = mergeWithDefaults<TestConfig>({ debug: false, name: null as any }, { debug: true, name: 'x' });
		expect(merged.debug).toBe(false);
		expect(merged.name).toBeNull();
	});

	it('gives each result its own copy of nested default objects', () => {
		const defaults: Partial<TestConfig> = { options: { size: 1, tags: ['a'] } };
		const a = mergeWithDefaults<TestConfig>({}, defaults);
		const b = mergeWithDefaults<TestConfig>({}, defaults);
		a.options!.size = 99;
		a.options!.tags.push('b');
		expect(b.options).toEqual({ size: 1, tags: ['a'] });
		expect(defaults.options).toEqual({ size: 1, tags: ['a'] });
	});

	it('uses provided nested values as given (shallow, as before)', () => {
		const options = { size: 5, tags: [] };
		const merged = mergeWithDefaults<TestConfig>({ options }, { options: { size: 1, tags: ['a'] } });
		expect(merged.options).toBe(options);
	});

	it('keeps class instances from defaults by reference', () => {
		const logger = new ConsoleLogger('shared');
		const merged = mergeWithDefaults<TestConfig>({}, { logger });
		expect(merged.logger).toBe(logger);
	});

	it('treats a __proto__ key as a plain own property', () => {
		const config = JSON.parse('{"__proto__": {"polluted": true}, "name": "n"}');
		const merged = mergeWithDefaults<TestConfig>(config);
		expect(({} as any).polluted).toBeUndefined();
		expect((merged as any).polluted).toBeUndefined();
		expect(Object.prototype.hasOwnProperty.call(merged, '__proto__')).toBe(true);
		expect(merged.name).toBe('n');
	});
});
