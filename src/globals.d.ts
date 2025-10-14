/**
 * Global type declarations for cross-runtime compatibility.
 *
 * This file exports type definitions for cross-runtime compatibility
 * between Deno and Node.js environments.
 *
 * @module globals
 */

/**
 * Deno process interface for spawning child processes
 */
export interface DenoProcess {
  run(options: { cmd: string[]; stdout: string; stderr: string }): unknown;
}

/**
 * Deno DNS interface for hostname resolution
 */
export interface DenoDNS {
  resolveDns(hostname: string, recordType: string): Promise<string[]>;
}

/**
 * Deno connection interface for TCP connections
 */
export interface DenoConnection {
  connect(options: { hostname: string; port: number }): Promise<unknown>;
}

/**
 * Node.js process interface
 */
export interface NodeProcess {
  versions?: { node?: string };
}
