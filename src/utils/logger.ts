/**
 * Logging abstraction for cross-runtime logging with configurable levels.
 *
 * This module provides a simple logger that can be configured to show/hide
 * different log levels. This is useful for debugging during development
 * while keeping production logs clean.
 *
 * @module logger
 */

/**
 * Available log levels
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'none';

/**
 * Log level hierarchy (higher number = more severe)
 */
const LOG_LEVEL_VALUES: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
  none: 4,
};

/**
 * Logger configuration
 */
export interface LoggerConfig {
  /** Minimum log level to display */
  level: LogLevel;
  /** Whether to include timestamps */
  timestamps?: boolean;
  /** Custom prefix for all log messages */
  prefix?: string;
}

/**
 * Logger class for consistent, configurable logging
 */
export class Logger {
  private config: Required<LoggerConfig>;

  /**
   * Creates a new logger instance
   *
   * @param config - Logger configuration
   *
   * @example
   * ```typescript
   * const logger = new Logger({ level: 'info' });
   * logger.debug('This won\'t show');
   * logger.info('This will show');
   * ```
   */
  constructor(config: LoggerConfig) {
    this.config = {
      level: config.level,
      timestamps: config.timestamps ?? false,
      prefix: config.prefix ?? '',
    };
  }

  /**
   * Sets the minimum log level
   *
   * @param level - The new log level
   */
  setLevel(level: LogLevel): void {
    this.config.level = level;
  }

  /**
   * Gets the current log level
   *
   * @returns The current log level
   */
  getLevel(): LogLevel {
    return this.config.level;
  }

  /**
   * Checks if a log level is enabled
   *
   * @param level - The level to check
   * @returns `true` if the level is enabled, `false` otherwise
   */
  private isLevelEnabled(level: LogLevel): boolean {
    return LOG_LEVEL_VALUES[level] >= LOG_LEVEL_VALUES[this.config.level];
  }

  /**
   * Formats a log message with optional timestamp and prefix
   *
   * @param message - The message to format
   * @returns Formatted message
   */
  private formatMessage(message: string): string {
    const parts: string[] = [];

    if (this.config.timestamps) {
      parts.push(`[${new Date().toISOString()}]`);
    }

    if (this.config.prefix) {
      parts.push(`[${this.config.prefix}]`);
    }

    parts.push(message);

    return parts.join(' ');
  }

  /**
   * Logs a debug message
   *
   * @param message - The message to log
   * @param args - Additional arguments to log
   */
  debug(message: string, ...args: unknown[]): void {
    if (this.isLevelEnabled('debug')) {
      console.debug(this.formatMessage(message), ...args);
    }
  }

  /**
   * Logs an info message
   *
   * @param message - The message to log
   * @param args - Additional arguments to log
   */
  info(message: string, ...args: unknown[]): void {
    if (this.isLevelEnabled('info')) {
      console.info(this.formatMessage(message), ...args);
    }
  }

  /**
   * Logs a warning message
   *
   * @param message - The message to log
   * @param args - Additional arguments to log
   */
  warn(message: string, ...args: unknown[]): void {
    if (this.isLevelEnabled('warn')) {
      console.warn(this.formatMessage(message), ...args);
    }
  }

  /**
   * Logs an error message
   *
   * @param message - The message to log
   * @param args - Additional arguments to log
   */
  error(message: string, ...args: unknown[]): void {
    if (this.isLevelEnabled('error')) {
      console.error(this.formatMessage(message), ...args);
    }
  }
}

/**
 * Default logger instance with 'error' level (only errors shown)
 */
export const defaultLogger = new Logger({ level: 'error' });

/**
 * Creates a logger for a specific module
 *
 * @param moduleName - The name of the module
 * @param level - The log level for this module (defaults to 'error')
 * @returns A new logger instance
 *
 * @example
 * ```typescript
 * const logger = createLogger('MRPClient', 'debug');
 * logger.debug('Connection established');
 * ```
 */
export function createLogger(moduleName: string, level: LogLevel = 'error'): Logger {
  return new Logger({ level, prefix: moduleName });
}
