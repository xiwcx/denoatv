/**
 * Apple TV device discovery example
 */

import { discoverDevices } from "../src/discovery/mdns.ts";

async function main() {
  console.log("🔍 Discovering Apple TV devices on the network...");
  console.log("⏱️  This may take up to 10 seconds...\n");
  
  try {
    const devices = await discoverDevices({ timeout: 10000 });
    
    if (devices.length === 0) {
      console.log("❌ No Apple TV devices found on the network");
      console.log("\n💡 Make sure your Apple TV is:");
      console.log("  - Connected to the same Wi-Fi network");
      console.log("  - Powered on and not in sleep mode");
      console.log("  - Running tvOS 7.0 or later");
      return;
    }
    
    console.log(`✅ Found ${devices.length} Apple TV device(s):\n`);
    
    devices.forEach((device, index) => {
      console.log(`📺 Device ${index + 1}:`);
      console.log(`   Name: ${device.name}`);
      console.log(`   Model: ${device.model}`);
      console.log(`   OS Version: ${device.osVersion}`);
      console.log(`   Address: ${device.address}:${device.port}`);
      console.log(`   ID: ${device.id}`);
      console.log(`   Capabilities:`);
      console.log(`     - MRP: ${device.capabilities.mrp ? '✅' : '❌'}`);
      console.log(`     - AirPlay: ${device.capabilities.airplay ? '✅' : '❌'}`);
      console.log(`     - AirPlay 2: ${device.capabilities.airplay2 ? '✅' : '❌'}`);
      console.log(`     - Video: ${device.capabilities.video ? '✅' : '❌'}`);
      console.log(`     - Audio: ${device.capabilities.audio ? '✅' : '❌'}`);
      console.log("");
    });
    
    console.log("💡 To connect to a device, use:");
    console.log(`   const appleTV = new AppleTV(devices[0]);`);
    console.log(`   await appleTV.connect();`);
    
  } catch (error) {
    console.error("❌ Discovery failed:", error instanceof Error ? error.message : 'Unknown error');
    console.log("\n🔧 Troubleshooting:");
    console.log("  - Check your network connection");
    console.log("  - Ensure multicast DNS is working");
    console.log("  - Try running with elevated permissions");
  }
}

// Run the example
if (import.meta.main) {
  main().catch(console.error);
}
