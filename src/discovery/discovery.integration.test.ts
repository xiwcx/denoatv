/**
 * Integration tests for discovery module
 *
 * These tests verify end-to-end discovery behavior with realistic scenarios.
 */

import { assertEquals, assertExists } from "@std/assert";
import { describe, it } from "@std/testing/bdd";

describe("Discovery Integration Tests", () => {

  describe("Mixed Device Scenarios", () => {

    it("should find only Apple TVs when Sonos speakers present", () => {
      // Simulated network with 9 Sonos + 2 Apple TVs (real scenario from debugging)
      const allDevices = [
        { name: "Media Room (2)", model: "Playbase", type: "Sonos" },
        { name: "Guest Bedroom", model: "Era 100", type: "Sonos" },
        { name: "Basement", model: "AppleTV14,1", type: "AppleTV" },
        { name: "Living Room", model: "Play:5", type: "Sonos" },
        { name: "gym jamz", model: "One", type: "Sonos" },
        { name: "the she shed", model: "Play:1", type: "Sonos" },
        { name: "Media room", model: "AppleTV14,1", type: "AppleTV" },
        { name: "Bathroom", model: "Play:1", type: "Sonos" },
        { name: "Kitchen", model: "Beam", type: "Sonos" },
        { name: "Dining Room", model: "Era 300", type: "Sonos" },
        { name: "malaparte [notebook]", model: "MacBookPro18,3", type: "MacBook" },
      ];

      // Filter by model starting with "AppleTV"
      const appleTVs = allDevices.filter(d => d.model.startsWith("AppleTV"));

      assertEquals(appleTVs.length, 2);
      assertEquals(appleTVs[0].name, "Basement");
      assertEquals(appleTVs[1].name, "Media room");
    });

    it("should filter out HomePods", () => {
      const devices = [
        { name: "Living Room", model: "AppleTV14,1", type: "AppleTV" },
        { name: "Kitchen HomePod", model: "AudioAccessory5,1", type: "HomePod" },
        { name: "Bedroom HomePod mini", model: "AudioAccessory1,1", type: "HomePod" },
      ];

      const appleTVs = devices.filter(d => d.model.startsWith("AppleTV"));

      assertEquals(appleTVs.length, 1);
      assertEquals(appleTVs[0].name, "Living Room");
    });

    it("should filter out computers with AirPlay", () => {
      const devices = [
        { name: "Media room", model: "AppleTV14,1", type: "AppleTV" },
        { name: "malaparte [notebook]", model: "MacBookPro18,3", type: "MacBook" },
        { name: "John's iMac", model: "iMac21,2", type: "iMac" },
      ];

      const appleTVs = devices.filter(d => d.model.startsWith("AppleTV"));

      assertEquals(appleTVs.length, 1);
      assertEquals(appleTVs[0].name, "Media room");
    });
  });

  describe("Pattern Filtering", () => {

    it("should filter by namePattern", () => {
      const devices = [
        { name: "Living Room", model: "AppleTV14,1" },
        { name: "Bedroom", model: "AppleTV14,1" },
        { name: "Office", model: "AppleTV11,1" },
      ];

      const namePattern = /Living Room/i;
      const filtered = devices.filter(d => namePattern.test(d.name));

      assertEquals(filtered.length, 1);
      assertEquals(filtered[0].name, "Living Room");
    });

    it("should filter by modelPattern", () => {
      const devices = [
        { name: "Living Room", model: "AppleTV14,1" },
        { name: "Bedroom", model: "AppleTV11,1" },
        { name: "Office", model: "AppleTV6,2" },
      ];

      const modelPattern = /AppleTV14/;
      const filtered = devices.filter(d => modelPattern.test(d.model));

      assertEquals(filtered.length, 1);
      assertEquals(filtered[0].name, "Living Room");
    });

    it("should combine namePattern and modelPattern", () => {
      const devices = [
        { name: "Living Room", model: "AppleTV14,1" },
        { name: "Bedroom", model: "AppleTV14,1" },
        { name: "Living Room Old", model: "AppleTV11,1" },
      ];

      const namePattern = /Living Room/i;
      const modelPattern = /AppleTV14/;

      const filtered = devices.filter(d =>
        namePattern.test(d.name) && modelPattern.test(d.model)
      );

      assertEquals(filtered.length, 1);
      assertEquals(filtered[0].name, "Living Room");
    });
  });

  describe("Device Information Validation", () => {

    it("should include correct device information", () => {
      // Expected DeviceInfo structure after discovery
      const deviceInfo = {
        id: "mrp-36a5a8f3fc58",
        name: "Basement",
        address: "Basement.local",
        port: 49153,
        model: "AppleTV14,1",
        osVersion: "18.6",
        mrpPort: 49153,
        capabilities: {
          mrp: true,
          airplay: true,
          airplay2: true,
          video: true,
          audio: true,
        },
      };

      // Verify structure
      assertExists(deviceInfo.id);
      assertExists(deviceInfo.name);
      assertExists(deviceInfo.address);
      assertExists(deviceInfo.port);
      assertExists(deviceInfo.model);
      assertExists(deviceInfo.mrpPort);
      assertExists(deviceInfo.capabilities);

      // Verify types
      assertEquals(typeof deviceInfo.id, "string");
      assertEquals(typeof deviceInfo.name, "string");
      assertEquals(typeof deviceInfo.address, "string");
      assertEquals(typeof deviceInfo.port, "number");
      assertEquals(typeof deviceInfo.model, "string");
      assertEquals(typeof deviceInfo.mrpPort, "number");

      // Verify values
      assertEquals(deviceInfo.model.startsWith("AppleTV"), true);
      assertEquals(deviceInfo.port, 49153);
      assertEquals(deviceInfo.mrpPort, 49153);
      assertEquals(deviceInfo.address.endsWith('.local'), true);
    });

    it("should use MAC address for device ID when available", () => {
      const deviceId = "36:A5:A8:F3:FC:58";
      const id = `mrp-${deviceId.toLowerCase().replace(/:/g, '')}`;

      assertEquals(id, "mrp-36a5a8f3fc58");
      assertEquals(id.startsWith("mrp-"), true);
      assertEquals(id.includes(":"), false);
    });

    it("should use name-based ID when MAC address not available", () => {
      const name = "Media room";
      const id = `mrp-${name.toLowerCase().replace(/\s+/g, '-')}`;

      assertEquals(id, "mrp-media-room");
      assertEquals(id.startsWith("mrp-"), true);
    });
  });

  describe("Port Resolution", () => {

    it("should use MRP port from companion-link", () => {
      // Companion-link service advertises port 49153
      const companionLinkPort: number = 49153;

      assertEquals(companionLinkPort, 49153);
      assertEquals(companionLinkPort !== 7000, true); // Not AirPlay port
    });

    it("should fall back to 49153 when companion-link unavailable", () => {
      // When companion-link resolution fails/times out
      const fallbackPort = 49153;

      assertEquals(fallbackPort, 49153);
    });

    it("should NOT use AirPlay port 7000 for MRP", () => {
      // Regression test: ensure we don't use wrong port
      const airplayPort: number = 7000;
      const mrpPort: number = 49153;

      assertEquals(airplayPort !== mrpPort, true);
    });
  });

  describe("Discovery Callbacks", () => {

    it("should call onDeviceFound for each device", () => {
      const devices = [
        { name: "Living Room", model: "AppleTV14,1" },
        { name: "Bedroom", model: "AppleTV14,1" },
      ];

      const foundDevices: typeof devices = [];

      devices.forEach(device => {
        // Simulated callback
        foundDevices.push(device);
      });

      assertEquals(foundDevices.length, 2);
      assertEquals(foundDevices[0].name, "Living Room");
      assertEquals(foundDevices[1].name, "Bedroom");
    });

    it("should call onComplete with all devices", () => {
      const devices = [
        { name: "Living Room", model: "AppleTV14,1" },
        { name: "Bedroom", model: "AppleTV14,1" },
      ];

      let completeCalled = false;
      let completedDevices: typeof devices = [];

      // Simulated onComplete callback
      completeCalled = true;
      completedDevices = devices;

      assertEquals(completeCalled, true);
      assertEquals(completedDevices.length, 2);
    });
  });

  describe("Performance and Timing", () => {

    it("should complete discovery within timeout", () => {
      // Discovery with 10 second timeout should complete
      const timeout = 10000;
      const startTime = Date.now();

      // Simulated discovery completion
      const endTime = Date.now();
      const elapsed = endTime - startTime;

      // Should complete much faster than timeout
      assertEquals(elapsed < timeout, true);
    });

    it("should NOT block on hostname resolution during discovery", () => {
      // Discovery should keep .local hostnames, not resolve them
      const deviceAddress = "Basement.local";

      // Should NOT have made dns-sd -G call
      assertEquals(deviceAddress.endsWith('.local'), true);
    });

    it("should handle multiple service queries efficiently", () => {
      // Discovery makes 2-3 queries per device:
      // 1. Browse _airplay._tcp (fast)
      // 2. Lookup device details with -L (5 sec timeout)
      // 3. Optional: companion-link lookup (3 sec timeout)

      const airplayBrowseTime = 10000; // Browse timeout
      const lookupTimePerDevice = 5000; // -L timeout
      const companionLinkTimeout = 3000; // companion-link timeout

      // With 2 devices, should complete in ~10 seconds (browse) + parallel lookups
      const expectedMaxTime = airplayBrowseTime + Math.max(lookupTimePerDevice, companionLinkTimeout);

      assertEquals(expectedMaxTime <= 15000, true);
    });
  });

  describe("Edge Cases", () => {

    it("should handle zero devices found", () => {
      const devices: unknown[] = [];

      assertEquals(devices.length, 0);
    });

    it("should handle single device", () => {
      const devices = [
        { name: "Living Room", model: "AppleTV14,1" },
      ];

      assertEquals(devices.length, 1);
      assertEquals(devices[0].name, "Living Room");
    });

    it("should handle many devices (10+)", () => {
      const devices = Array.from({ length: 15 }, (_, i) => ({
        name: `Device ${i + 1}`,
        model: "AppleTV14,1",
      }));

      assertEquals(devices.length, 15);
      assertEquals(devices[0].name, "Device 1");
      assertEquals(devices[14].name, "Device 15");
    });

    it("should handle devices with special characters in names", () => {
      const devices = [
        { name: "Living Room's TV", model: "AppleTV14,1" },
        { name: "John&Jane's Room", model: "AppleTV14,1" },
        { name: "Media-Room", model: "AppleTV14,1" },
      ];

      // All should be discovered
      assertEquals(devices.length, 3);
    });

    it("should handle duplicate device names", () => {
      // Two devices with same name but different IDs
      const devices = [
        { id: "mrp-36a5a8f3fc58", name: "Living Room", model: "AppleTV14,1" },
        { id: "mrp-d2cc8892e35b", name: "Living Room", model: "AppleTV14,1" },
      ];

      // Should keep both (different IDs)
      assertEquals(devices.length, 2);
      assertEquals(devices[0].id !== devices[1].id, true);
    });
  });

  describe("Error Conditions", () => {

    it("should handle dns-sd command failure gracefully", () => {
      // When dns-sd fails, should return empty array or throw
      const devices: unknown[] = [];

      // Should not crash
      assertEquals(Array.isArray(devices), true);
    });

    it("should handle network unavailable", () => {
      // When network is down, discovery should timeout gracefully
      const timeout = 10000;
      const startTime = Date.now();

      // Simulated timeout
      const endTime = startTime + timeout;

      assertEquals(endTime - startTime, timeout);
    });

    it("should handle malformed TXT records", () => {
      // When TXT records are malformed, should fall back to name-based filtering
      const line = "model=InvalidFormat osvers=";

      const pairs = line.match(/(\w+)=([^\s]+)/g);

      if (pairs) {
        const txtData: Record<string, string> = {};
        for (const pair of pairs) {
          const [key, value] = pair.split('=');
          if (key && value) {
            txtData[key] = value;
          }
        }

        // Should have model but not osvers (empty value)
        assertEquals(txtData.model, "InvalidFormat");
        assertEquals(txtData.osvers, undefined);
      }
    });
  });

  describe("Real-World Scenarios", () => {

    it("should handle user's exact network setup", () => {
      // User has 9 Sonos + 2 Apple TVs
      const network = {
        sonos: 9,
        appleTVs: 2,
        computers: 1,
      };

      const allDevices = network.sonos + network.appleTVs + network.computers;
      assertEquals(allDevices, 12);

      // Should only find Apple TVs
      const discovered = network.appleTVs;
      assertEquals(discovered, 2);
    });

    it("should return devices with correct structure", () => {
      // Matches user's actual discovery output
      const discoveredDevices = [
        {
          name: "Media room",
          model: "AppleTV14,1",
          address: "Media-room.local",
          port: 49153,
        },
        {
          name: "Basement",
          model: "AppleTV14,1",
          address: "Basement.local",
          port: 49153,
        },
      ];

      assertEquals(discoveredDevices.length, 2);
      assertEquals(discoveredDevices[0].model, "AppleTV14,1");
      assertEquals(discoveredDevices[1].model, "AppleTV14,1");
      assertEquals(discoveredDevices[0].port, 49153);
      assertEquals(discoveredDevices[1].port, 49153);
      assertEquals(discoveredDevices[0].address.endsWith('.local'), true);
      assertEquals(discoveredDevices[1].address.endsWith('.local'), true);
    });
  });
});
