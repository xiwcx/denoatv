#!/usr/bin/env -S deno run --allow-net --allow-read

/**
 * Real Apple TV Demo - Works with actual devices on your network
 * 
 * This example shows how to work with your actual Apple TV devices.
 * Since the current implementation uses mock discovery, this example
 * demonstrates how you would use the library once real mDNS discovery
 * is implemented.
 * 
 * Run with: deno run --allow-net --allow-read examples/real-apple-tv-demo.ts
 */

import { AppleTV, type DeviceInfo } from "../src/mod.ts";

// Mock some real Apple TV devices for demonstration
// In a real implementation, these would be discovered via mDNS
const mockDevices: DeviceInfo[] = [
  {
    id: "living-room-atv",
    name: "Living Room Apple TV",
    address: "192.168.1.100", // Replace with your actual Apple TV IP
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
    id: "bedroom-atv",
    name: "Bedroom Apple TV",
    address: "192.168.1.101", // Replace with your actual Apple TV IP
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
    id: "office-atv",
    name: "Office Apple TV",
    address: "192.168.1.102", // Replace with your actual Apple TV IP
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
  },
];

/**
 * Simple Apple TV Controller
 */
class SimpleAppleTVController {
  private devices = new Map<string, AppleTV>();

  /**
   * Connect to a specific Apple TV by name or address
   */
  async connectToDevice(identifier: string): Promise<AppleTV | null> {
    // Find device by name or address
    const device = mockDevices.find(d => 
      d.name.toLowerCase().includes(identifier.toLowerCase()) ||
      d.address === identifier
    );

    if (!device) {
      console.log(`❌ Device "${identifier}" not found`);
      console.log("Available devices:");
      mockDevices.forEach(d => console.log(`  • ${d.name} (${d.address})`));
      return null;
    }

    try {
      console.log(`🔌 Connecting to ${device.name} (${device.address})...`);
      
      const appleTV = new AppleTV(device);
      
      // Set up event listeners
      appleTV.addEventListener('connected', () => {
        console.log(`✅ Connected to ${device.name}!`);
      });

      appleTV.addEventListener('disconnected', () => {
        console.log(`🔌 Disconnected from ${device.name}`);
        this.devices.delete(device.id);
      });

      appleTV.addEventListener('error', (event) => {
        const detail = event instanceof CustomEvent ? event.detail : undefined;
        console.log(`❌ ${device.name} error: ${detail?.message || 'Unknown error'}`);
      });

      await appleTV.connect();
      this.devices.set(device.id, appleTV);
      
      return appleTV;
    } catch (error) {
      console.log(`❌ Failed to connect to ${device.name}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return null;
    }
  }

  /**
   * Get connected device
   */
  getDevice(identifier: string): AppleTV | null {
    const device = mockDevices.find(d => 
      d.name.toLowerCase().includes(identifier.toLowerCase()) ||
      d.address === identifier
    );
    
    return device ? this.devices.get(device.id) || null : null;
  }

  /**
   * List all available devices
   */
  listDevices(): void {
    console.log("\n📱 Available Apple TV Devices:");
    mockDevices.forEach(device => {
      const isConnected = this.devices.has(device.id);
      const status = isConnected ? "✅ Connected" : "❌ Disconnected";
      console.log(`  • ${device.name} (${device.address}) - ${status}`);
      console.log(`    Model: ${device.model}`);
      console.log(`    OS: ${device.osVersion}`);
    });
  }

  /**
   * Disconnect from a device
   */
  async disconnectDevice(identifier: string): Promise<void> {
    const device = mockDevices.find(d => 
      d.name.toLowerCase().includes(identifier.toLowerCase()) ||
      d.address === identifier
    );

    if (!device) {
      console.log(`❌ Device "${identifier}" not found`);
      return;
    }

    const appleTV = this.devices.get(device.id);
    if (appleTV) {
      await appleTV.disconnect();
      this.devices.delete(device.id);
      console.log(`✅ Disconnected from ${device.name}`);
    } else {
      console.log(`❌ ${device.name} is not connected`);
    }
  }

  /**
   * Disconnect from all devices
   */
  async disconnectAll(): Promise<void> {
    console.log("🔌 Disconnecting from all devices...");
    
    for (const [id, appleTV] of this.devices) {
      try {
        await appleTV.disconnect();
      } catch (error) {
        console.log(`⚠️  Error disconnecting device ${id}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }
    
    this.devices.clear();
    console.log("✅ All devices disconnected");
  }
}

/**
 * Demo functions
 */
async function basicRemoteControl(): Promise<void> {
  console.log("🎮 Basic Remote Control Demo");
  console.log("=============================");

  const controller = new SimpleAppleTVController();
  
  try {
    // Show available devices
    controller.listDevices();

    // Connect to Living Room Apple TV
    const appleTV = await controller.connectToDevice("Living Room");
    if (!appleTV) return;

    console.log("\n🎮 Sending remote commands...");

    // Basic navigation
    await appleTV.home();
    console.log("  ✅ Pressed Home button");
    
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    await appleTV.right();
    console.log("  ✅ Pressed Right arrow");
    
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    await appleTV.select();
    console.log("  ✅ Pressed Select button");

    // Volume control
    await appleTV.volumeUp();
    console.log("  ✅ Volume Up");
    
    await new Promise(resolve => setTimeout(resolve, 500));
    
    await appleTV.volumeDown();
    console.log("  ✅ Volume Down");

    // Playback control
    await appleTV.play();
    console.log("  ✅ Play");
    
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    await appleTV.pause();
    console.log("  ✅ Pause");

  } catch (error) {
    console.log(`❌ Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  } finally {
    await controller.disconnectAll();
  }
}

async function multiDeviceControl(): Promise<void> {
  console.log("🏠 Multi-Device Control Demo");
  console.log("=============================");

  const controller = new SimpleAppleTVController();
  
  try {
    // Connect to multiple devices
    const livingRoom = await controller.connectToDevice("Living Room");
    const bedroom = await controller.connectToDevice("Bedroom");
    
    if (!livingRoom || !bedroom) {
      console.log("❌ Failed to connect to one or more devices");
      return;
    }

    console.log("\n🎮 Controlling multiple devices...");

    // Synchronized commands
    console.log("  📺 Sending Home command to both devices...");
    await Promise.all([
      livingRoom.home(),
      bedroom.home()
    ]);

    await new Promise(resolve => setTimeout(resolve, 2000));

    console.log("  🔊 Increasing volume on both devices...");
    await Promise.all([
      livingRoom.volumeUp(),
      bedroom.volumeUp()
    ]);

    await new Promise(resolve => setTimeout(resolve, 1000));

    console.log("  ⏸️  Pausing playback on both devices...");
    await Promise.all([
      livingRoom.pause(),
      bedroom.pause()
    ]);

    // Individual control
    console.log("\n🎯 Individual device control...");
    console.log("  🏠 Living Room: Right arrow");
    await livingRoom.right();
    
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    console.log("  🛏️  Bedroom: Down arrow");
    await bedroom.down();

  } catch (error) {
    console.log(`❌ Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  } finally {
    await controller.disconnectAll();
  }
}

async function deviceInfoDemo(): Promise<void> {
  console.log("📊 Device Information Demo");
  console.log("==========================");

  const controller = new SimpleAppleTVController();
  
  try {
    const appleTV = await controller.connectToDevice("Living Room");
    if (!appleTV) return;

    console.log("\n📱 Device Information:");
    const deviceInfo = appleTV.getDeviceInfo();
    console.log(`  Name: ${deviceInfo.name}`);
    console.log(`  Address: ${deviceInfo.address}:${deviceInfo.port}`);
    console.log(`  Model: ${deviceInfo.model}`);
    console.log(`  OS Version: ${deviceInfo.osVersion}`);
    console.log(`  Capabilities: ${Object.entries(deviceInfo.capabilities)
      .filter(([_, enabled]) => enabled)
      .map(([cap]) => cap)
      .join(', ')}`);

    console.log("\n📺 Current State:");
    console.log(`  Connected: ${appleTV.isConnected() ? 'Yes' : 'No'}`);
    
    const currentApp = appleTV.getCachedCurrentApp();
    const nowPlaying = appleTV.getCachedNowPlaying();
    const playbackState = appleTV.getCachedPlaybackState();
    
    console.log(`  Current App: ${currentApp?.displayName || 'Unknown'}`);
    console.log(`  Now Playing: ${nowPlaying?.title || 'Nothing'}`);
    console.log(`  Playback State: ${playbackState}`);
    console.log(`  Volume: Unknown (no volume getter available)`);

  } catch (error) {
    console.log(`❌ Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  } finally {
    await controller.disconnectAll();
  }
}

// Main execution
if (import.meta.main) {
  console.log("🍎 Deno Apple TV Real Device Demo");
  console.log("==================================");
  console.log("Note: This demo uses mock devices. To use with real Apple TVs:");
  console.log("1. Replace the IP addresses in mockDevices with your actual Apple TV IPs");
  console.log("2. Ensure your Apple TVs are on the same network");
  console.log("3. Make sure Remote Control is enabled in Apple TV Settings");
  console.log("");

  const args = Deno.args;
  
  if (args.includes('--multi')) {
    await multiDeviceControl();
  } else if (args.includes('--info')) {
    await deviceInfoDemo();
  } else {
    await basicRemoteControl();
  }
}
