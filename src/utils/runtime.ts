/**
 * Cross-runtime utilities for detecting and working with different JavaScript runtimes.
 * Supports both Deno and Node.js environments.
 *
 * @module runtime
 */

import type { DenoProcess, DenoDNS, DenoConnection, NodeProcess } from "../globals.d.ts";

/**
 * Supported JavaScript runtimes
 */
export type Runtime = 'deno' | 'node' | 'unknown';

/**
 * Re-export types from globals for convenience
 */
export type { DenoProcess, DenoDNS, DenoConnection, NodeProcess };

/**
 * Detects the current JavaScript runtime environment.
 *
 * This function checks global objects to determine whether the code is
 * running in Deno, Node.js, or an unknown environment.
 *
 * @returns The detected runtime type
 *
 * @example
 * ```typescript
 * const runtime = getRuntime();
 * if (runtime === 'deno') {
 *   console.log('Running in Deno');
 * } else if (runtime === 'node') {
 *   console.log('Running in Node.js');
 * }
 * ```
 */
export function getRuntime(): Runtime {
  // Check for Deno runtime
  // deno-lint-ignore no-explicit-any
  if (typeof (globalThis as any).Deno !== 'undefined' && hasMethod((globalThis as any).Deno, 'run')) {
    return 'deno';
  }

  // Check for Node.js runtime
  // deno-lint-ignore no-explicit-any
  if (typeof (globalThis as any).Deno === 'undefined' && typeof (globalThis as any).process !== 'undefined' && hasObjectProperty((globalThis as any).process, 'versions')) {
    return 'node';
  }

  return 'unknown';
}

/**
 * Gets the global Deno object if running in Deno.
 *
 * @returns The Deno global object or undefined
 */
export function getGlobalDeno(): DenoProcess | DenoDNS | DenoConnection | undefined {
  // deno-lint-ignore no-explicit-any
  return typeof (globalThis as any).Deno !== 'undefined' ? (globalThis as any).Deno : undefined;
}

/**
 * Gets the global process object if running in Node.js.
 *
 * @returns The Node.js process object or undefined
 */
export function getGlobalProcess(): NodeProcess | undefined {
  // deno-lint-ignore no-explicit-any
  return typeof (globalThis as any).process !== 'undefined' ? (globalThis as any).process : undefined;
}

/**
 * Checks if currently running in Deno.
 *
 * @returns `true` if running in Deno, `false` otherwise
 */
export function isDenoRuntime(): boolean {
  const globalDeno = getGlobalDeno();
  return hasMethod(globalDeno, 'connect') || hasMethod(globalDeno, 'run');
}

/**
 * Checks if currently running in Node.js.
 *
 * @returns `true` if running in Node.js, `false` otherwise
 */
export function isNodeRuntime(): boolean {
  const globalProcess = getGlobalProcess();
  return hasObjectProperty(globalProcess, 'versions');
}

/**
 * Type guard to check if the Deno object supports process spawning.
 *
 * @param obj - Object to check
 * @returns `true` if the object is a DenoProcess, `false` otherwise
 */
export function isDenoProcess(obj: unknown): obj is DenoProcess {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    hasMethod(obj, 'run')
  );
}

/**
 * Type guard to check if the object is a Node.js process.
 *
 * @param obj - Object to check
 * @returns `true` if the object is a NodeProcess, `false` otherwise
 */
export function isNodeProcess(obj: unknown): obj is NodeProcess {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    hasObjectProperty(obj, 'versions')
  );
}

/**
 * Type guard to check if the Deno object supports DNS resolution.
 *
 * @param obj - Object to check
 * @returns `true` if the object is a DenoDNS, `false` otherwise
 */
export function isDenoDNS(obj: unknown): obj is DenoDNS {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    hasMethod(obj, 'resolveDns')
  );
}

/**
 * Type guard to check if the Deno object supports TCP connections.
 *
 * @param obj - Object to check
 * @returns `true` if the object is a DenoConnection, `false` otherwise
 */
export function isDenoConnection(obj: unknown): obj is DenoConnection {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    hasMethod(obj, 'connect')
  );
}

// Internal helper functions (use type guards from type-guards.ts)
function hasProperty<K extends string>(
  obj: unknown,
  key: K
): obj is Record<K, unknown> {
  return typeof obj === 'object' && obj !== null && key in obj;
}

function hasMethod<K extends string>(
  obj: unknown,
  methodName: K
): obj is Record<K, (...args: unknown[]) => unknown> {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    hasProperty(obj, methodName) &&
    typeof obj[methodName] === 'function'
  );
}

function hasObjectProperty<K extends string>(
  obj: unknown,
  propertyName: K
): obj is Record<K, object> {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    hasProperty(obj, propertyName) &&
    typeof obj[propertyName] === 'object' &&
    obj[propertyName] !== null
  );
}
