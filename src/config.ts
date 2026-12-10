import { LoggerInterface, NoopLogger } from './logger';

/**
 * Base configuration interface for all modules
 */
export interface ModuleConfig {
	/**
	 * Logger instance for the module
	 * Defaults to NoopLogger if not provided
	 */
	logger?: LoggerInterface;

	/**
	 * Enable debug mode
	 * Defaults to false
	 */
	debug?: boolean;
}

/**
 * Get default configuration values
 */
export function getDefaultConfig(): ModuleConfig {
	return {
		logger: new NoopLogger(),
		debug: false,
	};
}

/**
 * Merge provided config with defaults.
 *
 * Properties whose value is `undefined` are skipped, so they never replace a
 * default. Plain objects and arrays taken from the defaults are copied, so
 * each result gets its own nested default values. Values from `config` are
 * used as given.
 */
export function mergeWithDefaults<T extends ModuleConfig>(
	config?: Partial<T>,
	defaults?: Partial<T>
): T {
	const result: Record<PropertyKey, unknown> = {};
	assignDefined(result, getDefaultConfig(), true);
	assignDefined(result, defaults, true);
	assignDefined(result, config, false);
	return result as T;
}

function assignDefined(
	target: Record<PropertyKey, unknown>,
	source: object | undefined,
	clone: boolean
): void {
	if (!source) return;
	for (const key of Reflect.ownKeys(source)) {
		if (!Object.prototype.propertyIsEnumerable.call(source, key)) continue;
		const value = (source as Record<PropertyKey, unknown>)[key];
		if (value === undefined) continue;
		defineValue(target, key, clone ? clonePlain(value, new WeakMap()) : value);
	}
}

// Same semantics as object spread: always creates an own data property, even for '__proto__'.
function defineValue(target: object, key: PropertyKey, value: unknown): void {
	Object.defineProperty(target, key, {
		value,
		enumerable: true,
		writable: true,
		configurable: true,
	});
}

function isPlainObject(value: unknown): value is Record<PropertyKey, unknown> {
	if (value === null || typeof value !== 'object') return false;
	const proto = Object.getPrototypeOf(value);
	return proto === Object.prototype || proto === null;
}

/**
 * Deep-copies plain objects and arrays; anything else (class instances such as
 * loggers, functions, primitives) is returned as is.
 */
function clonePlain(value: unknown, seen: WeakMap<object, unknown>): unknown {
	if (!Array.isArray(value) && !isPlainObject(value)) {
		return value;
	}
	if (seen.has(value)) {
		return seen.get(value);
	}
	if (Array.isArray(value)) {
		const out: unknown[] = [];
		seen.set(value, out);
		for (let i = 0; i < value.length; i++) {
			out[i] = clonePlain(value[i], seen);
		}
		return out;
	}
	const out: Record<PropertyKey, unknown> = Object.create(Object.getPrototypeOf(value));
	seen.set(value, out);
	for (const key of Reflect.ownKeys(value)) {
		if (!Object.prototype.propertyIsEnumerable.call(value, key)) continue;
		defineValue(out, key, clonePlain(value[key], seen));
	}
	return out;
}
