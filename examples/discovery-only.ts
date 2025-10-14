#!/usr/bin/env -S deno run --allow-net --allow-run

/**
 * Apple TV discovery example - demonstrates device discovery without connection
 */

import { discoverDevices } from "../src/discovery/discovery.ts";

async function main() {
  console.log("🔍 Discovering Apple TV devices...");
  
  try {
    // Discover devices on the network
    const devices = await discoverDevices({ timeout: 10000 });
    
    if (devices.length === 0) {
      console.log("❌ No Apple TV devices found on the network");
      return;
    }
    
    console.log(`✅ Found ${devices.length} Apple TV device(s):`);
    devices.forEach((device, index) => {
      console.log(`\n${index + 1}. ${device.name}`);
      console.log(`   📍 Address: ${device.address}`);
      console.log(`   🔌 AirPlay Port: ${device.port}`);
      console.log(`   🔌 MRP Port: ${device.mrpPort}`);
      console.log(`   📱 Model: ${device.model}`);
      console.log(`   🆔 ID: ${device.id}`);
      console.log(`   🎯 Capabilities:`, device.capabilities);
    });
    
    console.log("\n📋 Discovery Summary:");
    console.log(`   • Total devices found: ${devices.length}`);
    console.log(`   • AirPlay services: ${devices.filter(d => d.capabilities.airplay).length}`);
    console.log(`   • MRP services: ${devices.filter(d => d.capabilities.mrp).length}`);
    console.log(`   • Video capable: ${devices.filter(d => d.capabilities.video).length}`);
    console.log(`   • Audio capable: ${devices.filter(d => d.capabilities.audio).length}`);
    
    console.log("\n✅ Discovery completed successfully!");
    console.log("\n💡 Next steps:");
    console.log("   • Implement proper MRP protocol for remote control");
    console.log("   • Add pairing flow for authentication");
    console.log("   • Implement command sending and state monitoring");
    
  } catch (error) {
    console.error("❌ Discovery failed:", error instanceof Error ? error.message : 'Unknown error');
  }
}

// Run the example
if (import.meta.main) {
  main().catch(console.error);
}
