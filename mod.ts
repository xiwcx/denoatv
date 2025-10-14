/**
 * DenoATV - TypeScript library for controlling Apple TV devices
 *
 * This is the main entry point for the library. Import the main classes and functions
 * from this module to use the library in your application.
 *
 * @module
 *
 * @example
 * ```typescript
 * import { AppleTV, discoverDevices } from "@denoatv/core";
 *
 * // Discover Apple TV devices
 * const devices = await discoverDevices({ timeout: 10000 });
 * console.log(`Found ${devices.length} devices`);
 *
 * // Connect to a device
 * const appleTV = new AppleTV(devices[0]);
 * await appleTV.connect();
 *
 * // Control the device
 * await appleTV.remote.play();
 * ```
 */

// Export main classes and functions from src/mod.ts
export * from "./src/mod.ts";
