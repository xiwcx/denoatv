#!/usr/bin/env -S deno run --allow-net --allow-read

/**
 * Example: Working with Multiple Apple TVs on Your Network
 * 
 * This example demonstrates how to discover, connect to, and control
 * multiple Apple TV devices on your local network.
 * 
 * Run with: deno run --allow-net --allow-read examples/multiple-apple-tvs.ts
 */

import { AppleTV, discoverDevices, type DeviceInfo } from "../src/mod.ts";

// Color codes for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

function log(message: string, color: keyof typeof colors = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

/**
 * Apple TV Manager - Handles multiple devices
 */
class AppleTVManager {
  private devices = new Map<string, AppleTV>();
  private connectedDevices = new Set<string>();

  /**
   * Discover all Apple TVs on the network
   */
  async discoverDevices(): Promise<DeviceInfo[]> {
    log("🔍 Discovering Apple TV devices on your network...", 'cyan');
    
    const devices = await discoverDevices({
      timeout: 10000, // 10 second timeout
    }, {
      onDeviceFound: (device) => {
        log(`  ✅ Found: ${device.name} (${device.address})`, 'green');
      },
      onComplete: (allDevices) => {
        log(`\n📱 Discovery complete: Found ${allDevices.length} Apple TV devices`, 'bright');
      }
    });

    return devices;
  }

  /**
   * Connect to a specific Apple TV
   */
  async connectToDevice(device: DeviceInfo): Promise<boolean> {
    try {
      log(`\n🔌 Connecting to ${device.name}...`, 'yellow');
      
      const appleTV = new AppleTV(device);
      
      // Set up event listeners
      this.setupEventListeners(appleTV, device);
      
      await appleTV.connect({
        timeout: 15000,
        retries: 3,
        keepAliveInterval: 30000
      });
      
      this.devices.set(device.id, appleTV);
      this.connectedDevices.add(device.id);
      
      log(`  ✅ Connected to ${device.name}!`, 'green');
      return true;
    } catch (error) {
      log(`  ❌ Failed to connect to ${device.name}: ${error instanceof Error ? error.message : 'Unknown error'}`, 'red');
      return false;
    }
  }

  /**
   * Connect to all discovered devices
   */
  async connectToAllDevices(devices: DeviceInfo[]): Promise<void> {
    log(`\n🔌 Connecting to ${devices.length} Apple TV devices...`, 'cyan');
    
    const connectionPromises = devices.map(device => this.connectToDevice(device));
    const results = await Promise.allSettled(connectionPromises);
    
    const successful = results.filter(r => r.status === 'fulfilled' && r.value).length;
    log(`\n📊 Connection Summary: ${successful}/${devices.length} devices connected`, 'bright');
  }

  /**
   * Set up event listeners for a device
   */
  private setupEventListeners(appleTV: AppleTV, device: DeviceInfo): void {
    appleTV.addEventListener('connected', () => {
      log(`  🎉 ${device.name} is now connected!`, 'green');
    });

    appleTV.addEventListener('disconnected', () => {
      log(`  🔌 ${device.name} disconnected`, 'yellow');
      this.connectedDevices.delete(device.id);
    });

    appleTV.addEventListener('error', (event) => {
      const detail = event instanceof CustomEvent ? event.detail : undefined;
      log(`  ❌ ${device.name} error: ${detail?.message || 'Unknown error'}`, 'red');
    });

    appleTV.addEventListener('stateChange', (event) => {
      const detail = event instanceof CustomEvent ? event.detail : undefined;
      log(`  📺 ${device.name} state changed:`, 'blue');
      console.log(`    Now Playing: ${detail?.title || 'Nothing'}`);
    });
  }

  /**
   * Get a connected device by name or ID
   */
  getDevice(identifier: string): AppleTV | null {
    // Try to find by name first
    for (const [_id, device] of this.devices) {
      if (device.getDeviceInfo().name.toLowerCase().includes(identifier.toLowerCase())) {
        return device;
      }
    }
    
    // Try to find by ID
    return this.devices.get(identifier) || null;
  }

  /**
   * Get all connected device IDs
   */
  getConnectedDeviceIds(): string[] {
    return Array.from(this.connectedDevices);
  }

  /**
   * List all connected devices
   */
  listConnectedDevices(): void {
    log(`\n📱 Connected Apple TV Devices (${this.connectedDevices.size}):`, 'bright');
    
    if (this.connectedDevices.size === 0) {
      log("  No devices connected", 'yellow');
      return;
    }

    for (const deviceId of this.connectedDevices) {
      const device = this.devices.get(deviceId);
      if (device) {
        const info = device.getDeviceInfo();
        log(`  • ${info.name}`, 'green');
        log(`    Address: ${info.address}:${info.port}`, 'cyan');
        log(`    Model: ${info.model}`, 'cyan');
        log(`    OS: ${info.osVersion}`, 'cyan');
        log(`    Capabilities: ${Object.entries(info.capabilities)
          .filter(([_, enabled]) => enabled)
          .map(([cap]) => cap.toUpperCase())
          .join(', ')}`, 'cyan');
      }
    }
  }

  /**
   * Send a command to all connected devices
   */
  async broadcastCommand(command: (device: AppleTV) => Promise<void>, commandName: string): Promise<void> {
    log(`\n📡 Broadcasting "${commandName}" to all connected devices...`, 'magenta');
    
    const promises = Array.from(this.connectedDevices).map(async (deviceId) => {
      const device = this.devices.get(deviceId);
      if (device) {
        try {
          await command(device);
          log(`  ✅ ${device.getDeviceInfo().name}: ${commandName}`, 'green');
        } catch (error) {
          log(`  ❌ ${device.getDeviceInfo().name}: ${commandName} failed - ${error instanceof Error ? error.message : 'Unknown error'}`, 'red');
        }
      }
    });

    await Promise.allSettled(promises);
  }

  /**
   * Disconnect from all devices
   */
  async disconnectAll(): Promise<void> {
    log(`\n🔌 Disconnecting from all devices...`, 'yellow');
    
    const disconnectPromises = Array.from(this.devices.values()).map(device => 
      device.disconnect().catch(error => 
        log(`  ⚠️  Disconnect error: ${error.message}`, 'yellow')
      )
    );

    await Promise.allSettled(disconnectPromises);
    this.devices.clear();
    this.connectedDevices.clear();
    
    log("  ✅ All devices disconnected", 'green');
  }
}

/**
 * Interactive demo function
 */
async function runInteractiveDemo(): Promise<void> {
  const manager = new AppleTVManager();
  
  try {
    // Step 1: Discover devices
    const devices = await manager.discoverDevices();
    
    if (devices.length === 0) {
      log("\n❌ No Apple TV devices found on your network", 'red');
      log("💡 Make sure your Apple TVs are on and connected to the same network", 'yellow');
      return;
    }

    // Step 2: Connect to all devices
    await manager.connectToAllDevices(devices);
    
    // Step 3: Show connected devices
    manager.listConnectedDevices();

    // Step 4: Interactive commands
    log(`\n🎮 Interactive Commands Available:`, 'bright');
    log("  • 'list' - Show connected devices", 'cyan');
    log("  • 'play' - Play on all devices", 'cyan');
    log("  • 'pause' - Pause on all devices", 'cyan');
    log("  • 'volume up' - Increase volume on all devices", 'cyan');
    log("  • 'volume down' - Decrease volume on all devices", 'cyan');
    log("  • 'home' - Go to home screen on all devices", 'cyan');
    log("  • 'select' - Press select on all devices", 'cyan');
    log("  • 'up/down/left/right' - Navigate on all devices", 'cyan');
    log("  • 'info <device>' - Get info about specific device", 'cyan');
    log("  • 'control <device> <command>' - Control specific device", 'cyan');
    log("  • 'quit' - Exit the demo", 'cyan');

    // Simple command loop (in a real app, you'd use a proper CLI library)
    log(`\n🎯 Type a command (or 'quit' to exit):`, 'bright');
    
    // For demo purposes, let's show some automated commands
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Demo: Show device info
    log(`\n📊 Device Information:`, 'bright');
    for (const deviceId of manager.getConnectedDeviceIds()) {
      const device = manager.getDevice(deviceId);
      if (device) {
        const info = device.getDeviceInfo();
        log(`\n📺 ${info.name}:`, 'green');
        log(`  • Address: ${info.address}:${info.port}`, 'cyan');
        log(`  • Model: ${info.model}`, 'cyan');
        log(`  • OS Version: ${info.osVersion}`, 'cyan');
        log(`  • MRP Port: ${info.mrpPort}`, 'cyan');
        log(`  • Capabilities: ${Object.entries(info.capabilities)
          .filter(([_, enabled]) => enabled)
          .map(([cap]) => cap)
          .join(', ')}`, 'cyan');
      }
    }

    // Demo: Broadcast commands
    log(`\n🎮 Broadcasting Commands Demo:`, 'bright');
    
    // Play command
    await manager.broadcastCommand(async (device) => {
      await device.play();
    }, "Play");

    await new Promise(resolve => setTimeout(resolve, 1000));

    // Pause command
    await manager.broadcastCommand(async (device) => {
      await device.pause();
    }, "Pause");

    await new Promise(resolve => setTimeout(resolve, 1000));

    // Volume up
    await manager.broadcastCommand(async (device) => {
      await device.volumeUp();
    }, "Volume Up");

    await new Promise(resolve => setTimeout(resolve, 1000));

    // Home command
    await manager.broadcastCommand(async (device) => {
      await device.home();
    }, "Home");

    log(`\n✅ Demo completed! All commands sent to connected devices.`, 'green');

  } catch (error) {
    log(`\n❌ Demo failed: ${error instanceof Error ? error.message : 'Unknown error'}`, 'red');
  } finally {
    // Clean up
    await manager.disconnectAll();
    log(`\n👋 Goodbye!`, 'bright');
  }
}

/**
 * Specific device control example
 */
async function controlSpecificDevice(): Promise<void> {
  const manager = new AppleTVManager();
  
  try {
    // Discover devices
    const devices = await manager.discoverDevices();
    
    if (devices.length === 0) {
      log("No devices found", 'red');
      return;
    }

    // Connect to the first device
    const firstDevice = devices[0];
    const connected = await manager.connectToDevice(firstDevice);
    
    if (!connected) {
      log("Failed to connect to device", 'red');
      return;
    }

    const appleTV = manager.getDevice(firstDevice.id);
    if (!appleTV) {
      log("Device not found", 'red');
      return;
    }

    log(`\n🎮 Controlling ${firstDevice.name}:`, 'bright');
    
    // Show current state
    const currentApp = appleTV.getCachedCurrentApp();
    const nowPlaying = appleTV.getCachedNowPlaying();
    const playbackState = appleTV.getCachedPlaybackState();
    
    log(`  📺 Current App: ${currentApp?.displayName || 'Unknown'}`, 'cyan');
    log(`  🎵 Now Playing: ${nowPlaying?.title || 'Nothing'}`, 'cyan');
    log(`  🔊 Volume: Unknown (no volume getter available)`, 'cyan');
    log(`  ▶️  State: ${playbackState}`, 'cyan');

    // Send some commands
    log(`\n  🎮 Sending commands...`, 'yellow');
    
    await appleTV.home();
    log(`    ✅ Home button pressed`, 'green');
    
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    await appleTV.right();
    log(`    ✅ Right arrow pressed`, 'green');
    
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    await appleTV.select();
    log(`    ✅ Select button pressed`, 'green');

  } catch (error) {
    log(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`, 'red');
  } finally {
    await manager.disconnectAll();
  }
}

// Main execution
if (import.meta.main) {
  log("🍎 Deno Apple TV Multi-Device Demo", 'bright');
  log("=====================================", 'bright');
  
  // Check command line arguments
  const args = Deno.args;
  
  if (args.includes('--specific')) {
    await controlSpecificDevice();
  } else {
    await runInteractiveDemo();
  }
}
