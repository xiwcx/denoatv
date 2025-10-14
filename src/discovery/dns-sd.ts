/**
 * DNS-SD based discovery using the system's dns-sd command
 * Cross-runtime compatible implementation
 */

import type { DeviceInfo, DiscoveryOptions } from "../types.ts";
import type { DiscoveryCallbacks } from "./types.ts";
import type { CrossRuntimeConnection } from "../protocols/mrp/types.ts";

// Constants
const DEFAULT_MRP_PORT = 49153;
const AIRPLAY_PORT = 7000;
const COMPANION_LINK_TIMEOUT = 3000;
const DNS_SD_LOOKUP_TIMEOUT = 5000;
const DNS_SD_HOSTNAME_TIMEOUT = 3000;
const DEFAULT_DISCOVERY_TIMEOUT = 10000;

// Debug logging flag (can be set via environment variable)
const DEBUG = Deno.env.get('DEBUG')?.includes('denoatv') || false;

function debugLog(...args: unknown[]) {
  if (DEBUG) {
    console.debug('[denoatv:discovery]', ...args);
  }
}

/**
 * Discovers Apple TV devices using the system's dns-sd command
 */
export async function discoverDevicesWithDNS_SD(
  options: DiscoveryOptions = {},
  callbacks?: DiscoveryCallbacks
): Promise<DeviceInfo[]> {
  const { timeout = DEFAULT_DISCOVERY_TIMEOUT, namePattern, modelPattern } = options;

  debugLog('Starting discovery with timeout:', timeout);
  const devices: DeviceInfo[] = [];

  try {
    // Discover Apple TV devices using AirPlay service (_airplay._tcp)
    // We filter based on TXT record model field starting with "AppleTV"
    const airplayDevices = await discoverAirPlayDevices(timeout);
    debugLog(`Found ${airplayDevices.length} Apple TV devices`);

    // Apply filters if provided
    for (const device of airplayDevices) {
      if (namePattern && !namePattern.test(device.name)) {
        debugLog(`Device "${device.name}" filtered out by namePattern`);
        continue;
      }
      if (modelPattern && !modelPattern.test(device.model)) {
        debugLog(`Device "${device.name}" filtered out by modelPattern`);
        continue;
      }

      devices.push(device);
      callbacks?.onDeviceFound?.(device);
    }

  } catch (error) {
    debugLog('Discovery error:', error);
    throw error;
  }

  debugLog(`Discovery complete: ${devices.length} devices found`);
  callbacks?.onComplete?.(devices);

  return devices;
}

/**
 * Discovers AirPlay devices using dns-sd command.
 *
 * This function browses for _airplay._tcp services and filters devices
 * based on TXT record model field starting with "AppleTV".
 */
async function discoverAirPlayDevices(timeout: number): Promise<DeviceInfo[]> {
  const deviceMap = new Map<string, DeviceInfo>();
  let isResolved = false;

  // Start dns-sd browse process for AirPlay service
  const child = await spawnProcess("dns-sd", ["-B", "_airplay._tcp"]);

  return new Promise((resolve, _reject) => {

    const resolveDevices = () => {
      if (!isResolved) {
        isResolved = true;
        resolve(Array.from(deviceMap.values()));
      }
    };

    // Set up timeout
    const timeoutId = setTimeout(() => {
      child.kill();
      resolveDevices();
    }, timeout);

    // Read output line by line
    const readOutput = async () => {
      try {
        await readProcessOutput(child, async (line) => {
          await processAirPlayLine(line, deviceMap);
        }, timeout);

        clearTimeout(timeoutId);
        resolveDevices();
      } catch (error) {
        console.warn("Error reading dns-sd output:", error);
        clearTimeout(timeoutId);
        resolveDevices();
      }
    };

    readOutput();
  });
}

/**
 * Discovers MRP devices using dns-sd command.
 *
 * NOTE: This function is currently unused. We use AirPlay-based discovery instead.
 * Kept for future use if direct MRP discovery is needed.
 *
 * This function specifically targets the _mediaremotetv._tcp service,
 * which is only broadcast by Apple TV devices (not HomePods, AirPort Express, etc.).
 */
async function _discoverMRPDevices(timeout: number): Promise<DeviceInfo[]> {
  const deviceMap = new Map<string, DeviceInfo>();
  let isResolved = false;

  // Start dns-sd browse process for MRP service
  const child = await spawnProcess("dns-sd", ["-B", "_mediaremotetv._tcp.local"]);
  
  return new Promise((resolve, _reject) => {
    
    const resolveDevices = () => {
      if (!isResolved) {
        isResolved = true;
        resolve(Array.from(deviceMap.values()));
      }
    };
    
    // Set up timeout
    const timeoutId = setTimeout(() => {
      child.kill();
      resolveDevices();
    }, timeout);
    
    // Read output line by line
    const readOutput = async () => {
      try {
        await readProcessOutput(child, async (line) => {
          await processMRPLine(line, deviceMap);
        }, timeout);

        clearTimeout(timeoutId);
        resolveDevices();
      } catch (error) {
        console.warn("Error reading MRP dns-sd output:", error);
        clearTimeout(timeoutId);
        resolveDevices();
      }
    };
    
    readOutput();
  });
}

/**
 * Process a line from AirPlay dns-sd output.
 *
 * This function parses mDNS browse results for the _airplay._tcp service,
 * resolves device details including TXT records, and filters based on the model field.
 */
async function processAirPlayLine(line: string, deviceMap: Map<string, DeviceInfo>): Promise<void> {
  // Skip header lines
  if (line.includes("DATE:") || line.includes("Timestamp") || line.includes("STARTING") || line.includes("Browsing")) {
    return;
  }

  // Parse dns-sd output format:
  // Timestamp     A/R    Flags  if Domain               Service Type         Instance Name
  // 19:38:55.052  Add        3  14 local.               _airplay._tcp.       Living Room

  const parts = line.trim().split(/\s+/);
  if (parts.length < 7) return;

  const action = parts[1]; // Add or Rmv
  // Device name is everything after the service type
  const serviceTypeIndex = parts.findIndex(part => part.includes('_airplay._tcp.'));
  if (serviceTypeIndex === -1 || serviceTypeIndex >= parts.length - 1) return;

  const instanceName = parts.slice(serviceTypeIndex + 1).join(' '); // Join remaining parts for multi-word names

  if (action === "Add" && instanceName) {
    debugLog(`Processing AirPlay device: "${instanceName}"`);
    // Try to resolve the device and get TXT records
    try {
      const resolvedInfo = await resolveAirPlayDeviceIP(instanceName);
      debugLog(`Resolved "${instanceName}": model=${resolvedInfo.model}, address=${resolvedInfo.address}`);

      // PRIMARY FILTER: Check if model field starts with "AppleTV"
      // This is the most reliable way to identify Apple TVs (from pyatv approach)
      if (resolvedInfo.model && resolvedInfo.model.startsWith('AppleTV')) {
        debugLog(`✓ "${instanceName}" is an Apple TV (model: ${resolvedInfo.model})`);
        // This is definitely an Apple TV
        // Try to get the MRP port from companion-link service (with timeout)
        try {
          const companionInfo = await Promise.race([
            resolveCompanionLinkPort(instanceName),
            new Promise<{address: string, port: number}>((_, reject) =>
              setTimeout(() => reject(new Error('Companion-link timeout')), COMPANION_LINK_TIMEOUT)
            )
          ]);
          resolvedInfo.port = companionInfo.port; // Use companion-link port for MRP
          debugLog(`  Using companion-link port: ${companionInfo.port}`);
        } catch (error) {
          // If companion-link resolution fails, use default MRP port
          debugLog(`  Companion-link failed, using default port ${DEFAULT_MRP_PORT}:`, error instanceof Error ? error.message : 'unknown');
          resolvedInfo.port = DEFAULT_MRP_PORT;
        }

        const deviceInfo = createDeviceInfoFromResolution(instanceName, resolvedInfo);
        deviceMap.set(deviceInfo.id, deviceInfo);
      } else if (!resolvedInfo.model && isAppleTVDevice(instanceName)) {
        // FALLBACK: If no model field in TXT records, use name-based filtering
        // This handles cases where TXT records aren't available
        debugLog(`⚠ "${instanceName}" has no model field, using name-based filtering (fallback)`);
        const deviceInfo = createDeviceInfo(instanceName, resolvedInfo.address, resolvedInfo.port);
        if (resolvedInfo.osVersion) deviceInfo.osVersion = resolvedInfo.osVersion;
        deviceMap.set(deviceInfo.id, deviceInfo);
      } else {
        debugLog(`✗ "${instanceName}" filtered out (model: ${resolvedInfo.model || 'none'})`);
      }
      // Otherwise, skip this device (Sonos, HomePod, etc.)
    } catch (error) {
      // If IP resolution fails, use name-based filtering as last resort
      debugLog(`Failed to resolve "${instanceName}":`, error instanceof Error ? error.message : 'unknown');
      if (isAppleTVDevice(instanceName)) {
        debugLog(`  Using name-based fallback for "${instanceName}"`);
        const hostname = `${instanceName.toLowerCase().replace(/\s+/g, '-')}.local`;
        const deviceInfo = createDeviceInfo(instanceName, hostname, DEFAULT_MRP_PORT);
        deviceMap.set(deviceInfo.id, deviceInfo);
      } else {
        debugLog(`  "${instanceName}" filtered out by name-based filter`);
      }
    }
  } else if (action === "Rmv") {
    // Remove device from map
    const deviceId = `mrp-${instanceName.toLowerCase().replace(/\s+/g, '-')}`;
    deviceMap.delete(deviceId);
  }
}

/**
 * Process a line from MRP dns-sd output.
 *
 * This function parses mDNS browse results for the _mediaremotetv._tcp service,
 * resolves device details including TXT records, and filters based on the model field.
 */
async function processMRPLine(line: string, deviceMap: Map<string, DeviceInfo>): Promise<void> {
  // Skip header lines
  if (line.includes("DATE:") || line.includes("Timestamp") || line.includes("STARTING") || line.includes("Browsing")) {
    return;
  }

  // Parse dns-sd output format:
  // Timestamp     A/R    Flags  if Domain               Service Type         Instance Name
  // 19:38:55.052  Add        3  14 local.               _mediaremotetv._tcp. Living Room

  const parts = line.trim().split(/\s+/);
  if (parts.length < 7) return;

  const action = parts[1]; // Add or Rmv
  // Device name is everything after the service type
  const serviceTypeIndex = parts.findIndex(part => part.includes('_mediaremotetv._tcp.local.'));
  if (serviceTypeIndex === -1 || serviceTypeIndex >= parts.length - 1) return;

  const instanceName = parts.slice(serviceTypeIndex + 1).join(' '); // Join remaining parts for multi-word names

  if (action === "Add" && instanceName) {
    // Try to resolve the device and get TXT records
    try {
      const resolvedInfo = await resolveMRPDeviceIP(instanceName);

      // PRIMARY FILTER: Check if model field starts with "AppleTV"
      // This is the most reliable way to identify Apple TVs (from pyatv approach)
      if (resolvedInfo.model && resolvedInfo.model.startsWith('AppleTV')) {
        // This is definitely an Apple TV
        const deviceInfo = createDeviceInfoFromResolution(instanceName, resolvedInfo);
        deviceMap.set(deviceInfo.id, deviceInfo);
      } else if (!resolvedInfo.model && isAppleTVDevice(instanceName)) {
        // FALLBACK: If no model field in TXT records, use name-based filtering
        // This handles cases where TXT records aren't available
        const deviceInfo = createDeviceInfo(instanceName, resolvedInfo.address, resolvedInfo.port);
        if (resolvedInfo.osVersion) deviceInfo.osVersion = resolvedInfo.osVersion;
        deviceMap.set(deviceInfo.id, deviceInfo);
      }
      // Otherwise, skip this device (HomePod, etc.)
    } catch (_error) {
      // If IP resolution fails, use name-based filtering as last resort
      if (isAppleTVDevice(instanceName)) {
        const hostname = `${instanceName.toLowerCase().replace(/\s+/g, '-')}.local`;
        const deviceInfo = createDeviceInfo(instanceName, hostname, DEFAULT_MRP_PORT); // Default MRP port
        deviceMap.set(deviceInfo.id, deviceInfo);
      }
    }
  } else if (action === "Rmv") {
    // Remove device from map
    const deviceId = `mrp-${instanceName.toLowerCase().replace(/\s+/g, '-')}`;
    deviceMap.delete(deviceId);
  }
}

/**
 * Resolve the IP address and metadata of an AirPlay device using dns-sd.
 *
 * This function queries the _airplay._tcp service and parses
 * TXT records to extract device model, deviceid, and other metadata.
 */
async function resolveAirPlayDeviceIP(instanceName: string): Promise<DeviceResolution> {
  const child = await spawnProcess("dns-sd", ["-L", instanceName, "_airplay._tcp", "local"]);

  return new Promise((resolve, reject) => {

    let output = "";

    const readOutput = async () => {
      try {
        await readProcessOutput(child, (line) => {
          output += line + '\n';
        }, DNS_SD_LOOKUP_TIMEOUT);

        // Parse the resolved information
        const lines = output.split('\n');
        let address = '';
        let port = AIRPLAY_PORT; // Default AirPlay port
        const txtData: Record<string, string> = {};

        for (const line of lines) {
          if (line.includes('can be reached at')) {
            const match = line.match(/can be reached at ([^:]+):(\d+)/);
            if (match) {
              address = match[1].replace(/\.$/, ''); // Remove trailing dot
              port = parseInt(match[2]);
            }
          }
          // Parse TXT records which are on the same line as "can be reached at"
          // Format: model=AppleTV14,1 osvers=18.6 deviceid=36:A5:A8:F3:FC:58 ...
          if (line.includes('model=') || line.includes('deviceid=') || line.includes('osvers=')) {
            // Extract key=value pairs from the line
            const pairs = line.match(/(\w+)=([^\s]+)/g);
            if (pairs) {
              for (const pair of pairs) {
                const [key, value] = pair.split('=');
                if (key && value) {
                  txtData[key] = value.replace(/^["']|["']$/g, '').replace(/\\/g, ''); // Remove quotes and backslashes
                }
              }
            }
          }
        }

        if (address) {
          // Keep .local hostname for now - it will be resolved when connecting
          // This speeds up discovery by avoiding extra DNS queries

          resolve({
            address,
            port,
            model: txtData.model,
            deviceId: txtData.deviceid,
            features: txtData.features,
            osVersion: txtData.osvers
          });
        } else {
          reject(new Error(`Could not resolve AirPlay IP for ${instanceName}`));
        }
      } catch (error) {
        reject(error);
      }
    };

    readOutput();
  });
}

/**
 * Resolve the MRP port from the companion-link service.
 *
 * Apple TVs advertise their MRP port via the _companion-link._tcp service.
 */
async function resolveCompanionLinkPort(instanceName: string): Promise<{address: string, port: number}> {
  const child = await spawnProcess("dns-sd", ["-L", instanceName, "_companion-link._tcp", "local"]);

  return new Promise((resolve, reject) => {

    let output = "";

    const readOutput = async () => {
      try {
        await readProcessOutput(child, (line) => {
          output += line + '\n';
        }, DNS_SD_LOOKUP_TIMEOUT);

        // Parse the resolved information
        const lines = output.split('\n');
        let address = '';
        let port = DEFAULT_MRP_PORT; // Default MRP port

        for (const line of lines) {
          if (line.includes('can be reached at')) {
            const match = line.match(/can be reached at ([^:]+):(\d+)/);
            if (match) {
              address = match[1].replace(/\.$/, ''); // Remove trailing dot
              port = parseInt(match[2]);
              break;
            }
          }
        }

        if (address && port) {
          resolve({ address, port });
        } else {
          reject(new Error(`Could not resolve companion-link port for ${instanceName}`));
        }
      } catch (error) {
        reject(error);
      }
    };

    readOutput();
  });
}

/**
 * Device resolution result with TXT record data
 */
interface DeviceResolution {
  address: string;
  port: number;
  model?: string;
  deviceId?: string;
  features?: string;
  osVersion?: string;
}

/**
 * Resolve the IP address and metadata of an MRP device using dns-sd.
 *
 * This function queries the _mediaremotetv._tcp service and parses
 * TXT records to extract device model, deviceid, and other metadata.
 */
async function resolveMRPDeviceIP(instanceName: string): Promise<DeviceResolution> {
  const child = await spawnProcess("dns-sd", ["-L", instanceName, "_mediaremotetv._tcp.local", "local"]);

  return new Promise((resolve, reject) => {

    let output = "";

    const readOutput = async () => {
      try {
        await readProcessOutput(child, (line) => {
          output += line + '\n';
        }, DNS_SD_LOOKUP_TIMEOUT);

        // Parse the resolved information
        const lines = output.split('\n');
        let address = '';
        let port = DEFAULT_MRP_PORT; // Default MRP port
        const txtData: Record<string, string> = {};

        for (const line of lines) {
          if (line.includes('can be reached at')) {
            const match = line.match(/can be reached at ([^:]+):(\d+)/);
            if (match) {
              address = match[1].replace(/\.$/, ''); // Remove trailing dot
              port = parseInt(match[2]);
            }
          } else if (line.trim().startsWith('TXT')) {
            // Parse TXT records line
            // Format: TXT [ key1=value1 key2=value2 ... ]
            const txtMatch = line.match(/TXT\s*\[(.*)\]/);
            if (txtMatch) {
              const txtString = txtMatch[1];
              // Split by spaces but handle quoted values
              const pairs = txtString.match(/(\w+)=([^\s]+)/g);
              if (pairs) {
                for (const pair of pairs) {
                  const [key, value] = pair.split('=');
                  if (key && value) {
                    txtData[key] = value.replace(/^["']|["']$/g, ''); // Remove quotes
                  }
                }
              }
            }
          }
        }

        if (address) {
          // Keep .local hostname for now - it will be resolved when connecting
          // This speeds up discovery by avoiding extra DNS queries

          resolve({
            address,
            port,
            model: txtData.model,
            deviceId: txtData.deviceid,
            features: txtData.features,
            osVersion: txtData.osvers
          });
        } else {
          reject(new Error(`Could not resolve MRP IP for ${instanceName}`));
        }
      } catch (error) {
        reject(error);
      }
    };

    readOutput();
  });
}

/**
 * Scan for MRP port on a device by trying common MRP ports.
 *
 * NOTE: This function is currently unused. We use companion-link service for port discovery.
 * Kept for future use if port scanning is needed as fallback.
 */
async function _findMRPPort(address: string): Promise<number | null> {
  // Use the same ports as pyatv: 3689, AIRPLAY_PORT, DEFAULT_MRP_PORT, 32498
  const commonMRPPorts = [3689, AIRPLAY_PORT, DEFAULT_MRP_PORT, 32498, 49153, 49154, 49155, 49156, 49157, 49158, 49159, 49160];
  
  for (const port of commonMRPPorts) {
    try {
      console.log(`🔍 Trying MRP port ${port} on ${address}...`);
      const isOpen = await testPortConnection(address, port);
      if (isOpen) {
        return port;
      }
    } catch (_error) {
      // Port is not open or connection failed
      continue;
    }
  }
  
  return null;
}

/**
 * Test if a port is running MRP protocol
 */
function testPortConnection(address: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      resolve(false);
    }, 2000); // 2 second timeout per port
    
    try {
      const connection = createConnection(address, port);
      connection.then(async (conn) => {
        try {
          // Try to send a simple MRP ping to see if it responds
          const pingData = new Uint8Array([0x00, 0x00, 0x00, 0x00]); // Simple ping
          await conn.write(pingData);
          
          // Wait a bit for response
          await new Promise(resolve => setTimeout(resolve, 100));
          
          clearTimeout(timeout);
          conn.close();
          resolve(true);
        } catch (_error) {
          clearTimeout(timeout);
          conn.close();
          resolve(false);
        }
      }).catch(() => {
        clearTimeout(timeout);
        resolve(false);
      });
    } catch {
      clearTimeout(timeout);
      resolve(false);
    }
  });
}

/**
 * Create a test connection to check if port is open
 */
async function createConnection(address: string, port: number): Promise<CrossRuntimeConnection> {
  const runtime = getRuntime();

  if (runtime === 'deno') {
    const globalDeno = getGlobalDeno();
    if (isDenoConnection(globalDeno)) {
      return await globalDeno.connect({ hostname: address, port });
    }
  }

  if (runtime === 'node') {
    const globalProcess = getGlobalProcess();
    if (globalProcess && globalProcess.versions?.node) {
      const { createConnection: netCreateConnection } = await import('node:net');
      return new Promise((resolve, reject) => {
        const socket = netCreateConnection(port, address);
        socket.on('connect', () => {
          // Create proper adapter that satisfies CrossRuntimeConnection interface
          const adapter: CrossRuntimeConnection = {
            read: (buffer: Uint8Array) => {
              // Node.js socket read adapter
              return new Promise((resolve) => {
                socket.once('data', (data: Uint8Array | unknown) => {
                  const uint8Data = data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
                  const bytes = Math.min(uint8Data.length, buffer.length);
                  buffer.set(uint8Data.subarray(0, bytes));
                  resolve(bytes);
                });
                socket.once('end', () => resolve(null));
              });
            },
            write: (data: Uint8Array) => {
              return new Promise((resolve, reject) => {
                socket.write(data, (err) => {
                  if (err) reject(err);
                  else resolve(data.length);
                });
              });
            },
            close: () => socket.destroy()
          };
          resolve(adapter);
        });
        socket.on('error', reject);
      });
    }
  }

  throw new Error(`Unsupported runtime: ${runtime}`);
}

/**
 * Check if a device name looks like an Apple TV device (FALLBACK METHOD).
 *
 * This function is now used as a fallback when TXT record model field is not available.
 * The primary filtering method is checking if the model field starts with "AppleTV".
 *
 * This filters out common non-Apple TV devices that might advertise MRP services
 * (like Sonos speakers, computers, etc.). It's designed to be permissive - only
 * excluding obvious non-Apple TV devices rather than requiring specific patterns.
 *
 * @param deviceName - The mDNS instance name to check
 * @returns `true` if the device appears to be an Apple TV, `false` otherwise
 */
function isAppleTVDevice(deviceName: string): boolean {
  const name = deviceName.toLowerCase();

  // Exclude known non-Apple TV device types that advertise AirPlay
  const excludePatterns = [
    'macbook',      // macOS computers
    'imac',         // macOS computers
    'mac mini',     // macOS computers
    'mac pro',      // macOS computers
    'mac studio',   // macOS computers
    'ipad',         // iPads
    'iphone',       // iPhones
    'sonos',        // Sonos speakers
    'samsung',      // Samsung TVs
    'lg ',          // LG TVs
    'sony',         // Sony TVs
    'vizio',        // Vizio TVs
    'roku',         // Roku devices
    'speaker',      // Generic speakers
    'soundbar',     // Soundbars
    'homepod',      // HomePods (not Apple TV)
  ];

  // Check if name matches any exclude pattern
  for (const pattern of excludePatterns) {
    if (name.includes(pattern)) {
      return false;
    }
  }

  // Exclude devices with numbers in parentheses, which typically indicate duplicates
  // e.g., "Living Room (2)"
  if (/\(\d+\)/.test(name)) {
    return false;
  }

  // If it passed all exclusion filters, assume it's an Apple TV
  // This is permissive - any AirPlay device that isn't excluded is considered an Apple TV
  return true;
}

/**
 * Get detailed information about a discovered device.
 *
 * NOTE: This function is currently unused. We use inline resolution in processAirPlayLine.
 * Kept for future use if separate device detail fetching is needed.
 */
async function _getDeviceDetails(instanceName: string): Promise<DeviceInfo | null> {
  try {
    // Use dns-sd to resolve the device
    const child = await spawnProcess("dns-sd", ["-L", instanceName, "_airplay._tcp", "local"]);
    
    return new Promise((resolve) => {
      let output = "";
      
      const readOutput = async () => {
        try {
          await readProcessOutput(child, (line) => {
            output += line + '\n';
          }, DNS_SD_LOOKUP_TIMEOUT);
          
          // Parse the resolved information
          const device = parseResolvedDevice(instanceName, output);
          resolve(device);
        } catch (_error) {
          resolve(null);
        }
      };
      
      readOutput();
    });
  } catch (_error) {
    return Promise.resolve(null);
  }
}

/**
 * Parse resolved device information from dns-sd output
 */
function parseResolvedDevice(instanceName: string, output: string): DeviceInfo | null {
  try {
    const lines = output.split('\n');
    let hostname = '';
    let port = AIRPLAY_PORT; // Default AirPlay port
    const txtData: Record<string, string> = {};
    
    for (const line of lines) {
      if (line.includes('can be reached at')) {
        // Extract hostname and port
        const match = line.match(/can be reached at ([^:]+):(\d+)/);
        if (match) {
          hostname = match[1];
          port = parseInt(match[2]);
        }
      } else if (line.includes('txt=')) {
        // Parse TXT records
        const txtMatch = line.match(/txt=(.+)/);
        if (txtMatch) {
          const txtString = txtMatch[1];
          const pairs = txtString.split(' ');
          for (const pair of pairs) {
            const [key, value] = pair.split('=');
            if (key && value) {
              txtData[key] = value;
            }
          }
        }
      }
    }
    
    if (!hostname) {
      // Fallback: try to resolve hostname from instance name
      hostname = `${instanceName.toLowerCase().replace(/\s+/g, '-')}.local`;
    }
    
    // Generate device info using helper
    const deviceInfo = createDeviceInfo(instanceName, hostname, port);
    
    // Override with parsed data if available
    if (txtData.model) deviceInfo.model = txtData.model;
    if (txtData.osvers) deviceInfo.osVersion = txtData.osvers;
    
    return deviceInfo;
  } catch (error) {
    console.warn('Failed to parse device info:', error);
    return null;
  }
}

/**
 * Cross-runtime process spawning utility
 */
// Type definitions for cross-runtime process handling
interface ProcessChild {
  kill(): void;
  close(): void;
  stdout: {
    readable: ReadableStream<Uint8Array>;
    close?(): void;
  };
  stderr: {
    readable: ReadableStream<Uint8Array>;
    close?(): void;
  };
}

interface DenoProcess {
  run(options: { cmd: string[]; stdout: string; stderr: string }): ProcessChild;
}

interface NodeProcess {
  versions?: { node?: string };
}

interface DenoDNS {
  resolveDns(hostname: string, recordType: string): Promise<string[]>;
}

interface DenoConnection {
  connect(options: { hostname: string; port: number }): Promise<CrossRuntimeConnection>;
}

// Global object type definitions
interface GlobalThisWithDeno extends Record<string, unknown> {
  Deno?: DenoProcess | DenoDNS | DenoConnection;
}

interface GlobalThisWithProcess extends Record<string, unknown> {
  process?: NodeProcess;
}

// Runtime detection utility
function getRuntime(): 'deno' | 'node' | 'unknown' {
  // deno-lint-ignore no-explicit-any
  if (typeof (globalThis as any).Deno !== 'undefined' && isDenoProcess((globalThis as any).Deno)) {
    return 'deno';
  }

  // deno-lint-ignore no-explicit-any
  if (typeof (globalThis as any).Deno === 'undefined' && typeof (globalThis as any).process !== 'undefined' && isNodeProcess((globalThis as any).process)) {
    return 'node';
  }

  return 'unknown';
}

// Global object access helpers
function getGlobalDeno(): DenoProcess | DenoDNS | DenoConnection | undefined {
  // deno-lint-ignore no-explicit-any
  return typeof (globalThis as any).Deno !== 'undefined' ? (globalThis as any).Deno : undefined;
}

function getGlobalProcess(): NodeProcess | undefined {
  // deno-lint-ignore no-explicit-any
  return typeof (globalThis as any).process !== 'undefined' ? (globalThis as any).process : undefined;
}

// Device creation helper
function createDeviceInfo(
  instanceName: string,
  address: string,
  port: number
): DeviceInfo {
  const deviceId = `mrp-${instanceName.toLowerCase().replace(/\s+/g, '-')}`;
  return {
    id: deviceId,
    name: instanceName,
    address,
    port,
    model: 'Apple TV',
    osVersion: 'Unknown',
    mrpPort: port, // Use the discovered MRP port
    capabilities: {
      mrp: true,
      airplay: true,
      airplay2: true,
      video: true,
      audio: true,
    },
  };
}

/**
 * Create DeviceInfo from resolved device information with TXT records.
 *
 * This function uses the deviceid from TXT records (if available) for unique identification,
 * which is more reliable than using the mDNS instance name.
 */
function createDeviceInfoFromResolution(
  instanceName: string,
  resolution: DeviceResolution
): DeviceInfo {
  // Use deviceid from TXT records if available (MAC address format)
  // Otherwise fallback to instance name-based ID
  const deviceId = resolution.deviceId
    ? `mrp-${resolution.deviceId.toLowerCase().replace(/:/g, '')}`
    : `mrp-${instanceName.toLowerCase().replace(/\s+/g, '-')}`;

  return {
    id: deviceId,
    name: instanceName,
    address: resolution.address,
    port: resolution.port,
    model: resolution.model || 'Apple TV',
    osVersion: resolution.osVersion || 'Unknown',
    mrpPort: resolution.port, // Use the discovered MRP port
    capabilities: {
      mrp: true,
      airplay: true,
      airplay2: true,
      video: true,
      audio: true,
    },
  };
}

// Stream reading helper
async function readProcessOutput(
  child: ProcessChild,
  onLine: (line: string) => Promise<void> | void,
  timeoutMs: number = DNS_SD_LOOKUP_TIMEOUT
): Promise<void> {
  const decoder = new TextDecoder();
  let buffer = "";
  const pendingOperations: Promise<void>[] = [];
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  let stderrReader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  let killed = false;

  // Start reading stderr to prevent resource leaks (but ignore the output)
  stderrReader = child.stderr.readable.getReader();
  const stderrDrain = (async () => {
    try {
      while (true) {
        const { done } = await stderrReader!.read();
        if (done) break;
      }
    } catch {
      // Ignore errors
    }
  })();

  const cleanup = async () => {
    if (killed) return; // Already cleaned up
    killed = true;

    // Cancel readers first to stop reading
    if (reader) {
      try {
        await reader.cancel();
      } catch {
        // Ignore
      }
    }
    if (stderrReader) {
      try {
        await stderrReader.cancel();
      } catch {
        // Ignore
      }
    }

    // Kill and close the process
    try {
      child.kill();
    } catch {
      // Process might already be killed
    }
    try {
      child.close();
    } catch {
      // Process might already be closed
    }

    // Wait for stderr drain to complete
    try {
      await stderrDrain;
    } catch {
      // Ignore
    }
  };

  const timeoutId = setTimeout(() => {
    // Don't await cleanup here, just trigger it
    cleanup().catch(() => {});
  }, timeoutMs);

  try {
    reader = child.stdout.readable.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || ''; // Keep incomplete line in buffer

      for (const line of lines) {
        if (line.trim()) {
          const operation = Promise.resolve(onLine(line));
          pendingOperations.push(operation);
        }
      }
    }

    // Wait for all pending async operations to complete
    await Promise.all(pendingOperations);
  } catch (_error) {
    // Expected error when timeout kills the process or reader is cancelled
  } finally {
    clearTimeout(timeoutId);
    await cleanup();
  }
}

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

function isProcessChild(obj: unknown): obj is ProcessChild {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    hasMethod(obj, 'kill') &&
    hasMethod(obj, 'close') &&
    hasProperty(obj, 'stdout') &&
    typeof obj.stdout === 'object' &&
    obj.stdout !== null &&
    'readable' in obj.stdout &&
    obj.stdout.readable instanceof ReadableStream &&
    hasProperty(obj, 'stderr') &&
    typeof obj.stderr === 'object' &&
    obj.stderr !== null &&
    'readable' in obj.stderr &&
    obj.stderr.readable instanceof ReadableStream
  );
}

function isDenoProcess(obj: unknown): obj is DenoProcess {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    hasMethod(obj, 'run')
  );
}

function isNodeProcess(obj: unknown): obj is NodeProcess {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    hasObjectProperty(obj, 'versions')
  );
}

function isDenoDNS(obj: unknown): obj is DenoDNS {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    hasMethod(obj, 'resolveDns')
  );
}

function isDenoConnection(obj: unknown): obj is DenoConnection {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    hasMethod(obj, 'connect')
  );
}

async function spawnProcess(command: string, args: string[]): Promise<ProcessChild> {
  const runtime = getRuntime();
  
  if (runtime === 'deno') {
    const globalDeno = getGlobalDeno();
    if (isDenoProcess(globalDeno)) {
      const result = globalDeno.run({ cmd: [command, ...args], stdout: 'piped', stderr: 'piped' });
      if (isProcessChild(result)) {
        return result;
      }
    }
  }
  
  if (runtime === 'node') {
    const globalProcess = getGlobalProcess();
    if (globalProcess && globalProcess.versions?.node) {
      // Use dynamic import for Node.js modules
      const { spawn } = await import('node:child_process');
      const result = spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'] });
      if (isProcessChild(result)) {
        return result;
      }
    }
  }
  
  throw new Error(`Unsupported runtime: ${runtime}`);
}

/**
 * Centralized hostname resolution service with caching
 */
class HostnameResolver {
  private cache = new Map<string, string[]>();
  private pendingResolutions = new Map<string, Promise<string[]>>();

  /**
   * Resolve a hostname to IP addresses with caching
   */
  async resolve(hostname: string): Promise<string[]> {
    // Return cached result if available
    if (this.cache.has(hostname)) {
      return this.cache.get(hostname)!;
    }

    // Return pending resolution if already in progress
    if (this.pendingResolutions.has(hostname)) {
      return this.pendingResolutions.get(hostname)!;
    }

    // Start new resolution
    const resolutionPromise = this.performResolution(hostname);
    this.pendingResolutions.set(hostname, resolutionPromise);

    try {
      const result = await resolutionPromise;
      this.cache.set(hostname, result);
      return result;
    } finally {
      this.pendingResolutions.delete(hostname);
    }
  }

  /**
   * Check if a hostname is already resolved and cached
   */
  isResolved(hostname: string): boolean {
    return this.cache.has(hostname);
  }

  /**
   * Get cached resolution or null if not resolved
   */
  getCached(hostname: string): string[] | null {
    return this.cache.get(hostname) || null;
  }

  /**
   * Perform the actual hostname resolution
   */
  private async performResolution(hostname: string): Promise<string[]> {
    const runtime = getRuntime();
    
    if (runtime === 'deno') {
      return await this.resolveWithDeno(hostname);
    } else if (runtime === 'node') {
      return await this.resolveWithNode(hostname);
    } else {
      throw new Error(`Unsupported runtime: ${runtime}`);
    }
  }

  /**
   * Resolve using Deno's built-in DNS resolver
   */
  private async resolveWithDeno(hostname: string): Promise<string[]> {
    const globalDeno = getGlobalDeno();
    if (isDenoDNS(globalDeno)) {
      return await globalDeno.resolveDns(hostname, 'A');
    }
    throw new Error('Deno DNS not available');
  }

  /**
   * Resolve using Node.js DNS module
   */
  private async resolveWithNode(hostname: string): Promise<string[]> {
    const { promisify } = await import('node:util');
    const dns = await import('node:dns');
    const resolve4 = promisify(dns.resolve4);
    return await resolve4(hostname);
  }

  /**
   * Resolve .local hostnames using dns-sd -G for accurate mDNS resolution
   */
  async resolveLocal(hostname: string): Promise<string[]> {
    const child = await spawnProcess("dns-sd", ["-G", "v4", hostname]);

    let output = "";
    await readProcessOutput(child, (line) => {
      output += line + '\n';
    }, DNS_SD_HOSTNAME_TIMEOUT);

    // Parse dns-sd -G output for IP addresses
    // Format: Timestamp   A/R  Flags  IF  Hostname   Address   TTL
    // Example: 18:09:41.142  Add  40000002  14  Basement.local.  192.168.1.23  4500
    const lines = output.split('\n');
    const addresses: string[] = [];

    for (const line of lines) {
      // Skip header lines
      if (line.includes('DATE:') || line.includes('Timestamp') || line.includes('STARTING')) {
        continue;
      }

      // Look for lines with "Add" action and extract the IP address
      const parts = line.trim().split(/\s+/);
      if (parts.length >= 6 && parts[1] === 'Add') {
        // The address is typically at index 5
        const address = parts[5];
        // Validate it's an IPv4 address
        if (/^\d+\.\d+\.\d+\.\d+$/.test(address)) {
          addresses.push(address);
        }
      }
    }

    if (addresses.length > 0) {
      return addresses;
    } else {
      throw new Error(`No IP addresses found for ${hostname}`);
    }
  }
}

// Global resolver instance
const hostnameResolver = new HostnameResolver();

// Export the resolver for use in other modules
export { hostnameResolver };
