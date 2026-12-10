/**
 * Brands used to recognise toolkit errors created by any installed copy of
 * this package (Symbol.for keys are shared across copies).
 */
const brands = new Map<Function, symbol>();

function brand(cls: Function, name: string): void {
	const key = Symbol.for(`ubc-genai-toolkit-core.${name}`);
	brands.set(cls, key);
	Object.defineProperty(cls.prototype, key, { value: true });
}

/**
 * Standard error type for all modules
 */
export class ToolkitError extends Error {
	/**
	 * `instanceof` also recognises errors created by a different installed copy
	 * of ubc-genai-toolkit-core (for example when two packages depend on
	 * different versions of it).
	 */
	static [Symbol.hasInstance](instance: unknown): boolean {
		if (Function.prototype[Symbol.hasInstance].call(this, instance)) {
			return true;
		}
		const key = brands.get(this);
		return (
			key !== undefined &&
			instance !== null &&
			typeof instance === 'object' &&
			(instance as Record<symbol, unknown>)[key] === true
		);
	}

	code: number;
	timestamp: string;
	details?: any;

	constructor(message: string, code: number = 500, details?: any) {
		super(message);
		this.name = this.constructor.name;
		this.code = code;
		this.timestamp = new Date().toISOString();
		this.details = details;
	}
}

/**
 * Configuration error
 */
export class ConfigurationError extends ToolkitError {
	constructor(message: string, details?: any) {
		super(message, 400, details);
	}
}

/**
 * Authentication error
 */
export class AuthenticationError extends ToolkitError {
	constructor(message: string, details?: any) {
		super(message, 401, details);
	}
}

/**
 * Network error
 */
export class NetworkError extends ToolkitError {
	constructor(message: string, details?: any) {
		super(message, 503, details);
	}
}

/**
 * API error
 */
export class APIError extends ToolkitError {
	constructor(message: string, code: number = 500, details?: any) {
		super(message, code, details);
	}
}

brand(ToolkitError, 'ToolkitError');
brand(ConfigurationError, 'ConfigurationError');
brand(AuthenticationError, 'AuthenticationError');
brand(NetworkError, 'NetworkError');
brand(APIError, 'APIError');
