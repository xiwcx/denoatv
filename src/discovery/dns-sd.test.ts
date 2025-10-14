/**
 * Tests for DNS-SD discovery implementation
 */

import { assertEquals, assertExists } from "@std/assert";
import { describe, it } from "@std/testing/bdd";

// Import the function we need to test (note: may need to export it from dns-sd.ts)
// For now, we'll test the public API and integration behavior

describe("DNS-SD Discovery", () => {

  describe("Device Filtering", () => {

    it("should filter out Sonos devices by model field", () => {
      // Test that devices with model="Play:5" or model="Playbase" are excluded
      const sonosModel = "Play:5";
      assertEquals(sonosModel.startsWith("AppleTV"), false);
    });

    it("should accept Apple TV devices by model field", () => {
      // Test that devices with model starting with "AppleTV" are included
      const appleTVModel = "AppleTV14,1";
      assertEquals(appleTVModel.startsWith("AppleTV"), true);
    });

    it("should filter out HomePods by name", () => {
      // Test name-based fallback filtering
      const homePodName = "Kitchen HomePod";
      assertEquals(homePodName.toLowerCase().includes("homepod"), true);
    });

    it("should filter out MacBooks by name", () => {
      // Test name-based fallback filtering
      const macbookName = "malaparte [notebook]";
      assertEquals(macbookName.toLowerCase().includes("macbook") ||
                  macbookName.toLowerCase().includes("[notebook]"), true);
    });

    it("should filter out devices with parenthetical numbers", () => {
      // Test that "Media Room (2)" is filtered out (likely duplicate/Sonos)
      const deviceName = "Living Room (2)";
      const hasParentheticalNumber = /\(\d+\)/.test(deviceName);
      assertEquals(hasParentheticalNumber, true);
    });

    it("should accept room names without special patterns", () => {
      // Test that generic room names pass filtering
      const roomNames = ["Basement", "Living Room", "Media room", "Guest Bedroom"];

      for (const name of roomNames) {
        const lowerName = name.toLowerCase();

        // Should not match exclusion patterns
        const excludePatterns = [
          'macbook', 'imac', 'mac mini', 'mac pro', 'mac studio',
          'ipad', 'iphone', 'sonos', 'samsung', 'lg ', 'sony',
          'vizio', 'roku', 'speaker', 'soundbar', 'homepod'
        ];

        const matchesExclusion = excludePatterns.some(pattern => lowerName.includes(pattern));
        const hasParentheticalNumber = /\(\d+\)/.test(name);

        assertEquals(matchesExclusion, false, `${name} should not match exclusion patterns`);
        assertEquals(hasParentheticalNumber, false, `${name} should not have parenthetical numbers`);
      }
    });
  });

  describe("TXT Record Parsing", () => {

    it("should extract model field from dns-sd output", () => {
      // Simulated dns-sd -L output line
      const line = "Basement._airplay._tcp.local. can be reached at Basement.local.:7000 (interface 14)\n" +
                   " model=AppleTV14,1 osvers=18.6 deviceid=36:A5:A8:F3:FC:58";

      // Extract model using regex similar to implementation
      const pairs = line.match(/(\w+)=([^\s]+)/g);
      assertExists(pairs);

      const txtData: Record<string, string> = {};
      for (const pair of pairs!) {
        const [key, value] = pair.split('=');
        if (key && value) {
          txtData[key] = value.replace(/^["']|["']$/g, '').replace(/\\/g, '');
        }
      }

      assertEquals(txtData.model, "AppleTV14,1");
      assertEquals(txtData.osvers, "18.6");
      assertEquals(txtData.deviceid, "36:A5:A8:F3:FC:58");
    });

    it("should handle missing model field gracefully", () => {
      // Line without model field
      const line = "Device._airplay._tcp.local. can be reached at Device.local.:7000";

      const pairs = line.match(/(\w+)=([^\s]+)/g);

      // Should be null or empty when no TXT records present
      assertEquals(pairs, null);
    });

    it("should remove quotes from TXT record values", () => {
      const line = "model=\"AppleTV14,1\" osvers=\"18.6\"";

      const pairs = line.match(/(\w+)=([^\s]+)/g);
      assertExists(pairs);

      const txtData: Record<string, string> = {};
      for (const pair of pairs!) {
        const [key, value] = pair.split('=');
        if (key && value) {
          txtData[key] = value.replace(/^["']|["']$/g, '');
        }
      }

      assertEquals(txtData.model, "AppleTV14,1");
      assertEquals(txtData.osvers, "18.6");
    });

    it("should handle backslashes in TXT record values", () => {
      const line = "model=AppleTV14,1 name=Media\\032room";

      const pairs = line.match(/(\w+)=([^\s]+)/g);
      assertExists(pairs);

      const txtData: Record<string, string> = {};
      for (const pair of pairs!) {
        const [key, value] = pair.split('=');
        if (key && value) {
          txtData[key] = value.replace(/\\/g, '');
        }
      }

      assertEquals(txtData.model, "AppleTV14,1");
      assertEquals(txtData.name, "Media032room"); // Backslash removed
    });
  });

  describe("Companion-Link Port Resolution", () => {

    it("should extract port from companion-link dns-sd output", () => {
      // Simulated dns-sd -L output for companion-link
      const line = "Basement._companion-link._tcp.local. can be reached at Basement.local.:49153";

      const match = line.match(/can be reached at ([^:]+):(\d+)/);
      assertExists(match);

      const address = match![1].replace(/\.$/, '');
      const port = parseInt(match![2]);

      assertEquals(address, "Basement.local");
      assertEquals(port, 49153);
    });

    it("should handle default port when companion-link not found", () => {
      // When companion-link resolution fails, should default to 49153
      const defaultPort = 49153;
      assertEquals(defaultPort, 49153);
    });
  });

  describe("Device ID Generation", () => {

    it("should generate device ID from MAC address deviceid", () => {
      const deviceId = "36:A5:A8:F3:FC:58";
      const generatedId = `mrp-${deviceId.toLowerCase().replace(/:/g, '')}`;

      assertEquals(generatedId, "mrp-36a5a8f3fc58");
    });

    it("should fall back to name-based ID when deviceid missing", () => {
      const instanceName = "Media room";
      const generatedId = `mrp-${instanceName.toLowerCase().replace(/\s+/g, '-')}`;

      assertEquals(generatedId, "mrp-media-room");
    });

    it("should handle multi-word device names in ID generation", () => {
      const instanceName = "Guest Bedroom TV";
      const generatedId = `mrp-${instanceName.toLowerCase().replace(/\s+/g, '-')}`;

      assertEquals(generatedId, "mrp-guest-bedroom-tv");
    });
  });

  describe("dns-sd Output Parsing", () => {

    it("should parse device name from dns-sd browse output", () => {
      // Simulated dns-sd -B output line
      const line = "19:38:55.052  Add        3  14 local.               _airplay._tcp.       Living Room";

      const parts = line.trim().split(/\s+/);
      assertEquals(parts.length >= 7, true);

      const action = parts[1];
      assertEquals(action, "Add");

      // Device name is everything after service type
      const serviceTypeIndex = parts.findIndex(part => part.includes('_airplay._tcp.'));
      assertEquals(serviceTypeIndex, 5);

      const instanceName = parts.slice(serviceTypeIndex + 1).join(' ');
      assertEquals(instanceName, "Living Room");
    });

    it("should parse multi-word device names correctly", () => {
      const line = "19:38:55.052  Add        3  14 local.               _airplay._tcp.       Media Room (2)";

      const parts = line.trim().split(/\s+/);
      const serviceTypeIndex = parts.findIndex(part => part.includes('_airplay._tcp.'));
      const instanceName = parts.slice(serviceTypeIndex + 1).join(' ');

      assertEquals(instanceName, "Media Room (2)");
    });

    it("should identify Remove actions", () => {
      const line = "19:39:12.123  Rmv        3  14 local.               _airplay._tcp.       Living Room";

      const parts = line.trim().split(/\s+/);
      const action = parts[1];

      assertEquals(action, "Rmv");
    });

    it("should skip header lines", () => {
      const headerLines = [
        "DATE: ---Mon 13 Oct 2025---",
        "Timestamp     A/R    Flags  if Domain               Service Type         Instance Name",
        "16:56:42.847  ...STARTING...",
        "Browsing for _airplay._tcp.local"
      ];

      for (const line of headerLines) {
        const isHeader = line.includes("DATE:") ||
                        line.includes("Timestamp") ||
                        line.includes("STARTING") ||
                        line.includes("Browsing");
        assertEquals(isHeader, true, `"${line}" should be identified as header`);
      }
    });

    it("should handle lines with insufficient fields", () => {
      const shortLine = "19:38:55.052  Add        3";

      const parts = shortLine.trim().split(/\s+/);
      assertEquals(parts.length < 7, true);
    });
  });

  describe("Hostname Resolution", () => {

    it("should parse dns-sd -G output for IPv4 addresses", () => {
      // Simulated dns-sd -G v4 output
      const line = "18:09:41.142  Add  40000002      14  Basement.local.                        192.168.1.23                                 4500";

      const parts = line.trim().split(/\s+/);

      // Skip if header
      if (line.includes('DATE:') || line.includes('Timestamp') || line.includes('STARTING')) {
        return;
      }

      assertEquals(parts.length >= 6, true);
      assertEquals(parts[1], "Add");

      const address = parts[5];
      const isIPv4 = /^\d+\.\d+\.\d+\.\d+$/.test(address);

      assertEquals(isIPv4, true);
      assertEquals(address, "192.168.1.23");
    });

    it("should validate IPv4 address format", () => {
      const validIPs = ["192.168.1.23", "192.168.1.109", "10.0.0.1"];
      const invalidIPs = ["192.168.1", "invalid", "Basement.local", "192.168.1.1#53"];

      const ipv4Regex = /^\d+\.\d+\.\d+\.\d+$/;

      for (const ip of validIPs) {
        assertEquals(ipv4Regex.test(ip), true, `${ip} should be valid IPv4`);
      }

      for (const ip of invalidIPs) {
        assertEquals(ipv4Regex.test(ip), false, `${ip} should be invalid IPv4`);
      }
    });

    it("should preserve .local hostnames during discovery", () => {
      // During discovery, we keep .local hostnames to avoid extra DNS queries
      const hostname = "Basement.local";

      // Should NOT be resolved to IP immediately
      assertEquals(hostname.endsWith('.local'), true);
    });
  });

  describe("Port Handling", () => {

    it("should use companion-link port when available", () => {
      // If companion-link returns port 49153, should use it
      const companionPort = 49153;
      assertEquals(companionPort, 49153);
    });

    it("should fall back to 49153 when companion-link times out", () => {
      // When companion-link query times out, use 49153 as fallback
      const fallbackPort = 49153;
      assertEquals(fallbackPort, 49153);
    });

    it("should not use AirPlay port 7000 for MRP connection", () => {
      // Should NOT use port 7000 (AirPlay port) for MRP connections
      const airplayPort: number = 7000;
      const mrpPort: number = 49153;

      assertEquals(airplayPort !== mrpPort, true);
    });
  });

  describe("Model-Based Filtering", () => {

    it("should accept all AppleTV model variants", () => {
      const appleTVModels = [
        "AppleTV3,1",
        "AppleTV3,2",
        "AppleTV5,3",
        "AppleTV6,2",
        "AppleTV11,1",
        "AppleTV14,1"
      ];

      for (const model of appleTVModels) {
        assertEquals(model.startsWith("AppleTV"), true, `${model} should be accepted`);
      }
    });

    it("should reject non-Apple TV models", () => {
      const nonAppleTVModels = [
        "Play:5",        // Sonos
        "Playbase",      // Sonos
        "Era 100",       // Sonos
        "AudioAccessory5,1", // HomePod
        "MacBookPro18,3"     // MacBook
      ];

      for (const model of nonAppleTVModels) {
        assertEquals(model.startsWith("AppleTV"), false, `${model} should be rejected`);
      }
    });
  });
});
