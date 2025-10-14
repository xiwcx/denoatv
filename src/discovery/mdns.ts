/**
 * Apple TV device discovery using dns-sd
 */

import type { DeviceInfo, DiscoveryOptions } from "../types.ts";
import type { DiscoveryCallbacks } from "./types.ts";
import { discoverDevicesWithDNS_SD } from "./dns-sd.ts";

/**
 * Discovers Apple TV devices on the local network using dns-sd.
 * 
 * This function searches for Apple TV devices by looking for AirPlay services
 * on the local network using the system's dns-sd command. It returns a list of
 * discovered devices with their connection information and capabilities.
 * 
 * @param options - Discovery configuration options
 * @param options.timeout - Discovery timeout in milliseconds (default: 10000)
 * @param options.namePattern - Optional regex pattern to filter devices by name
 * @param options.modelPattern - Optional regex pattern to filter devices by model
 * @param callbacks - Optional callbacks for discovery events
 * @param callbacks.onDeviceFound - Called when a new device is discovered
 * @param callbacks.onComplete - Called when discovery is complete
 * 
 * @returns Promise that resolves to an array of discovered device information
 * 
 * @example
 * ```typescript
 * // Basic discovery
 * const devices = await discoverDevices();
 * console.log(`Found ${devices.length} Apple TV devices`);
 * 
 * // Discovery with custom timeout and filtering
 * const devices = await discoverDevices({
 *   timeout: 10000,
 *   namePattern: /Living Room/i
 * });
 * 
 * // Discovery with callbacks
 * const devices = await discoverDevices({}, {
 *   onDeviceFound: (device) => console.log(`Found: ${device.name}`),
 *   onComplete: (allDevices) => console.log(`Discovery complete: ${allDevices.length} devices`)
 * });
 * ```
 */
export async function discoverDevices(
  options: DiscoveryOptions = {},
  callbacks?: DiscoveryCallbacks
): Promise<DeviceInfo[]> {
  console.log("🔍 Discovering Apple TV devices using dns-sd...");
  
  return await discoverDevicesWithDNS_SD(options, callbacks);
}

/**
 * Mock discovery implementation for development and testing.
 * 
 * This provides realistic mock Apple TV devices for testing the library
 * without requiring actual devices on the network.
 * 
 * @param options - Discovery options
 * @param callbacks - Discovery callbacks
 * @returns Promise resolving to mock device array
 * @private
 */
function _discoverDevicesMock(
  options: DiscoveryOptions = {},
  callbacks?: DiscoveryCallbacks
): Promise<DeviceInfo[]> {
  const { timeout = 5000, namePattern, modelPattern } = options;

  return new Promise((resolve) => {
    console.log("🔍 Mock discovery: Searching for Apple TV devices...");

    // Simulate discovery delay
    const discoveryDelay = Math.min(timeout, 2000);

    setTimeout(() => {
      // Mock devices for testing
      const mockDevices: DeviceInfo[] = [
        {
          id: "mock-living-room",
          name: "Living Room Apple TV",
          address: "192.168.1.100",
          port: 49152,
          model: "Apple TV 4K (3rd generation)",
          osVersion: "17.2",
          mrpPort: 49152,
          capabilities: {
            mrp: true,
            airplay: true,
            airplay2: true,
            video: true,
            audio: true,
          },
        },
        {
          id: "mock-bedroom",
          name: "Bedroom Apple TV",
          address: "192.168.1.101",
          port: 49152,
          model: "Apple TV HD",
          osVersion: "17.1",
          mrpPort: 49152,
          capabilities: {
            mrp: true,
            airplay: true,
            airplay2: true,
            video: true,
            audio: true,
          },
        },
        {
          id: "mock-office",
          name: "Office Apple TV",
          address: "192.168.1.102",
          port: 49152,
          model: "Apple TV 4K (2nd generation)",
          osVersion: "17.2",
          mrpPort: 49152,
          capabilities: {
            mrp: true,
            airplay: true,
            airplay2: true,
            video: true,
            audio: true,
          },
        }
      ];

      // Apply filters if provided
      let filteredDevices = mockDevices;

      if (namePattern) {
        filteredDevices = filteredDevices.filter(device =>
          namePattern.test(device.name)
        );
      }

      if (modelPattern) {
        filteredDevices = filteredDevices.filter(device =>
          modelPattern.test(device.model)
        );
      }

      // Simulate discovery events
      filteredDevices.forEach((device, index) => {
        setTimeout(() => {
          console.log(`✅ Found: ${device.name} (${device.address}:${device.port})`);
          callbacks?.onDeviceFound?.(device);
        }, index * 200);
      });

      // Complete discovery
      setTimeout(() => {
        console.log(`📱 Discovery complete: Found ${filteredDevices.length} Apple TV device(s)`);
        console.log("💡 These are mock devices for testing. Replace with real mDNS discovery for production.");
        callbacks?.onComplete?.(filteredDevices);
        resolve(filteredDevices);
      }, filteredDevices.length * 200 + 100);

    }, discoveryDelay);
  });
}

/**
 * Discover a single device by name or address
 */
export async function discoverDevice(
  identifier: string,
  options: DiscoveryOptions = {}
): Promise<DeviceInfo | null> {
  const devices = await discoverDevices(options);

  // Try to find by name first, then by address
  return devices.find(d =>
    d.name.toLowerCase().includes(identifier.toLowerCase()) ||
    d.address === identifier
  ) || null;
}