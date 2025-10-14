/**
 * Basic Apple TV remote control example
 */

import { AppleTV, discoverDevices } from "../src/mod.ts";

async function main() {
  console.log("🔍 Discovering Apple TV devices...");
  
  // Set up a global timeout to exit the script if it takes too long
  const scriptTimeout = setTimeout(() => {
    console.log("\n⏰ Script timeout reached. Exiting...");
    Deno.exit(1);
  }, 30000); // 30 second timeout for the entire script
  
  try {
    // Discover devices on the network
    const devices = await discoverDevices({ timeout: 10000 });
    
    if (devices.length === 0) {
      console.log("❌ No Apple TV devices found on the network");
      clearTimeout(scriptTimeout);
      return;
    }
    
    console.log(`✅ Found ${devices.length} device(s):`);
    devices.forEach((device, index) => {
      console.log(`  ${index + 1}. ${device.name} (${device.model}) - ${device.address}:${device.port}`);
    });
    
    // Connect to the first device
    const device = devices[0];
    console.log(`\n📱 Connecting to ${device.name}...`);
    
    const appleTV = new AppleTV(device);
    
    // Set up event handlers
    appleTV.addEventListener('connected', () => {
      console.log("✅ Connected to Apple TV");
    });
    
    appleTV.addEventListener('disconnected', () => {
      console.log("❌ Disconnected from Apple TV");
    });
    
    appleTV.addEventListener('error', (event) => {
      const detail = event instanceof CustomEvent ? event.detail : undefined;
      console.error("❌ Error:", detail?.message || 'Unknown error');
      
      // If it's a timeout error, exit the script
      if (detail?.message?.includes('timeout') || detail?.message?.includes('Response timeout')) {
        console.log("⏰ Connection timeout detected. Exiting...");
        clearTimeout(scriptTimeout);
        Deno.exit(1);
      }
    });
    
    appleTV.addEventListener('stateChange', (event) => {
      const detail = event instanceof CustomEvent ? event.detail : undefined;
      if (detail?.title) {
        console.log("🎵 Now playing:", detail.title, "-", detail.artist || 'Unknown');
      }
    });
    
    // Connect to the device with timeout handling
    try {
      await Promise.race([
        appleTV.connect(),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Connection timeout')), 10000)
        )
      ]);
    } catch (error) {
      console.error("❌ Connection failed:", error instanceof Error ? error.message : 'Unknown error');
      clearTimeout(scriptTimeout);
      return;
    }
    
    console.log("\n🎮 Remote control ready! Try these commands:");
    console.log("  - Press UP arrow");
    console.log("  - Press SELECT");
    console.log("  - Press HOME");
    console.log("  - Press PLAY");
    
    // Example: Send some basic commands
    console.log("\n📺 Sending test commands...");
    
    // Navigate up
    console.log("  ↑ Pressing UP...");
    await appleTV.up();
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Press select
    console.log("  ✓ Pressing SELECT...");
    await appleTV.select();
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Go home
    console.log("  🏠 Pressing HOME...");
    await appleTV.home();
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Get current app info
    console.log("\n📱 Getting current app info...");
    try {
      const currentApp = await appleTV.getCurrentApp();
      if (currentApp) {
        console.log(`  Current app: ${currentApp.displayName} (${currentApp.bundleId})`);
      } else {
        console.log("  No app currently running");
      }
    } catch (_error) {
      console.log("  Could not get current app info");
    }
    
    // Get now playing info
    console.log("\n🎵 Getting now playing info...");
    try {
      const nowPlaying = await appleTV.getNowPlaying();
      if (nowPlaying.title) {
        console.log(`  Now playing: ${nowPlaying.title} - ${nowPlaying.artist}`);
      } else {
        console.log("  Nothing currently playing");
      }
    } catch (_error) {
      console.log("  Could not get now playing info");
    }
    
    console.log("\n✅ Example completed! Disconnecting...");
    await appleTV.disconnect();
    
    // Clear the timeout since we completed successfully
    clearTimeout(scriptTimeout);
    
  } catch (error) {
    console.error("❌ Error:", error instanceof Error ? error.message : 'Unknown error');
    clearTimeout(scriptTimeout);
  }
}

// Run the example
if (import.meta.main) {
  main().catch(console.error);
}
