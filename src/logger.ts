import { escapeLineBreaks, redact, RedactKey } from './redact';

/**
 * Standard logger interface used across all modules
 */
export interface LoggerInterface {
	debug(message: string, metadata?: Record<string, any>): void;
	info(message: string, metadata?: Record<string, any>): void;
	warn(message: string, metadata?: Record<string, any>): void;
	error(message: string, metadata?: Record<string, any>): void;
}

/**
 * Options for `ConsoleLogger`.
 */
export interface ConsoleLoggerOptions {
	/** Additional metadata key names or patterns whose values should be redacted. */
	redactKeys?: RedactKey[];
}

/**
 * Simple console logger implementation.
 *
 * Values of secret-looking metadata keys (see `redact()`) are replaced with
 * `'[REDACTED]'`, and line breaks in messages are escaped so that each call
 * produces a single log entry.
 */
export class ConsoleLogger implements LoggerInterface {
	constructor(
		private prefix: string = '',
		private options: ConsoleLoggerOptions = {}
	) {}

	debug(message: string, metadata?: Record<string, any>): void {
		this.write(console.debug, 'DEBUG', message, metadata);
	}

	info(message: string, metadata?: Record<string, any>): void {
		this.write(console.info, 'INFO', message, metadata);
	}

	warn(message: string, metadata?: Record<string, any>): void {
		this.write(console.warn, 'WARN', message, metadata);
	}

	error(message: string, metadata?: Record<string, any>): void {
		this.write(console.error, 'ERROR', message, metadata);
	}

	private write(
		fn: (...args: unknown[]) => void,
		level: string,
		message: string,
		metadata?: Record<string, any>
	): void {
		const line = escapeLineBreaks(`[${this.prefix}] ${level}: ${message}`);
		// '%s' keeps any '%' sequences in the message from being treated as format specifiers.
		fn.call(console, '%s', line, this.prepareMetadata(metadata));
	}

	private prepareMetadata(metadata: unknown): unknown {
		if (!metadata) {
			return '';
		}
		if (typeof metadata === 'string') {
			return escapeLineBreaks(metadata);
		}
		return redact(metadata, this.options.redactKeys);
	}
}

/**
 * No-operation logger for when logging is disabled
 */
export class NoopLogger implements LoggerInterface {
	debug(): void {}
	info(): void {}
	warn(): void {}
	error(): void {}
}