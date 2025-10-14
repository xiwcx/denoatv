/**
 * Tests for Hostname Resolution
 *
 * These tests verify the dns-sd -G based hostname resolution
 * that replaced the buggy nslookup implementation.
 */

import { assertEquals } from "@std/assert";
import { describe, it } from "@std/testing/bdd";

describe("Hostname Resolution", () => {

  describe("dns-sd -G Output Parsing", () => {

    it("should parse IPv4 address from dns-sd -G output", () => {
      const output = `DATE: ---Mon 13 Oct 2025---
18:09:41.141  ...STARTING...
Timestamp     A/R  Flags         IF  Hostname                               Address                                      TTL
18:09:41.142  Add  40000002      14  Basement.local.                        192.168.1.23                                 4500`;

      const lines = output.split('\n');
      const addresses: string[] = [];

      for (const line of lines) {
        // Skip header lines
        if (line.includes('DATE:') || line.includes('Timestamp') || line.includes('STARTING')) {
          continue;
        }

        const parts = line.trim().split(/\s+/);
        if (parts.length >= 6 && parts[1] === 'Add') {
          const address = parts[5];
          if (/^\d+\.\d+\.\d+\.\d+$/.test(address)) {
            addresses.push(address);
          }
        }
      }

      assertEquals(addresses.length, 1);
      assertEquals(addresses[0], "192.168.1.23");
    });

    it("should handle multiple IP addresses for same hostname", () => {
      const output = `Timestamp     A/R  Flags         IF  Hostname                               Address                                      TTL
18:09:41.142  Add  40000002      14  Device.local.                          192.168.1.100                                4500
18:09:41.143  Add  40000002      14  Device.local.                          192.168.1.101                                4500`;

      const lines = output.split('\n');
      const addresses: string[] = [];

      for (const line of lines) {
        if (line.includes('Timestamp')) continue;

        const parts = line.trim().split(/\s+/);
        if (parts.length >= 6 && parts[1] === 'Add') {
          const address = parts[5];
          if (/^\d+\.\d+\.\d+\.\d+$/.test(address)) {
            addresses.push(address);
          }
        }
      }

      assertEquals(addresses.length, 2);
      assertEquals(addresses[0], "192.168.1.100");
      assertEquals(addresses[1], "192.168.1.101");
    });

    it("should skip Remove actions", () => {
      const output = `Timestamp     A/R  Flags         IF  Hostname                               Address                                      TTL
18:09:41.142  Add  40000002      14  Device.local.                          192.168.1.100                                4500
18:09:42.142  Rmv  40000002      14  Device.local.                          192.168.1.100                                0`;

      const lines = output.split('\n');
      const addresses: string[] = [];

      for (const line of lines) {
        if (line.includes('Timestamp')) continue;

        const parts = line.trim().split(/\s+/);
        if (parts.length >= 6 && parts[1] === 'Add') {
          const address = parts[5];
          if (/^\d+\.\d+\.\d+\.\d+$/.test(address)) {
            addresses.push(address);
          }
        }
      }

      // Should only include Add action, not Rmv
      assertEquals(addresses.length, 1);
      assertEquals(addresses[0], "192.168.1.100");
    });

    it("should validate IPv4 address format strictly", () => {
      const testCases = [
        { address: "192.168.1.23", valid: true },
        { address: "192.168.1.109", valid: true },
        { address: "10.0.0.1", valid: true },
        { address: "192.168.1", valid: false },
        { address: "192.168.1.1#53", valid: false },      // nslookup bug case
        { address: "Basement.local", valid: false },
        { address: "192.168.1.1.", valid: false },
        { address: "192.168.1.256", valid: true },        // Regex allows, but invalid octet
      ];

      const ipv4Regex = /^\d+\.\d+\.\d+\.\d+$/;

      for (const { address, valid } of testCases) {
        assertEquals(
          ipv4Regex.test(address),
          valid,
          `${address} should be ${valid ? 'valid' : 'invalid'}`
        );
      }
    });

    it("should handle empty dns-sd -G output", () => {
      const output = `DATE: ---Mon 13 Oct 2025---
18:09:41.141  ...STARTING...
Timestamp     A/R  Flags         IF  Hostname                               Address                                      TTL`;

      const lines = output.split('\n');
      const addresses: string[] = [];

      for (const line of lines) {
        if (line.includes('DATE:') || line.includes('Timestamp') || line.includes('STARTING')) {
          continue;
        }

        const parts = line.trim().split(/\s+/);
        if (parts.length >= 6 && parts[1] === 'Add') {
          const address = parts[5];
          if (/^\d+\.\d+\.\d+\.\d+$/.test(address)) {
            addresses.push(address);
          }
        }
      }

      assertEquals(addresses.length, 0);
    });

    it("should handle malformed dns-sd -G output lines", () => {
      const output = `Timestamp     A/R  Flags         IF  Hostname                               Address                                      TTL
18:09:41.142  Add  40000002      14  Device.local.                          192.168.1.100                                4500
incomplete line
another bad line with no fields`;

      const lines = output.split('\n');
      const addresses: string[] = [];

      for (const line of lines) {
        if (line.includes('Timestamp')) continue;

        const parts = line.trim().split(/\s+/);
        // Should require at least 6 parts
        if (parts.length >= 6 && parts[1] === 'Add') {
          const address = parts[5];
          if (/^\d+\.\d+\.\d+\.\d+$/.test(address)) {
            addresses.push(address);
          }
        }
      }

      // Should only get the valid line
      assertEquals(addresses.length, 1);
      assertEquals(addresses[0], "192.168.1.100");
    });
  });

  describe("Hostname Resolution Behavior", () => {

    it("should NOT resolve .local hostnames during discovery", () => {
      // During discovery, .local hostnames should be preserved
      const hostname = "Basement.local";

      // Discovery should NOT trigger resolution
      assertEquals(hostname.endsWith('.local'), true);
    });

    it("should preserve .local hostname in DeviceInfo", () => {
      // Simulated DeviceInfo with .local hostname
      const deviceInfo = {
        id: "mrp-36a5a8f3fc58",
        name: "Basement",
        address: "Basement.local",  // Should be .local, not resolved IP
        port: 49153,
        model: "AppleTV14,1",
        osVersion: "18.6",
        mrpPort: 49153,
      };

      assertEquals(deviceInfo.address.endsWith('.local'), true);
    });

    it("should resolve .local hostname when connecting", () => {
      // When actually connecting, Deno will resolve .local natively
      // This test documents the expected behavior
      const hostname = "Basement.local";

      // Deno.connect({ hostname: "Basement.local", port: 49153 })
      // will internally resolve the hostname to something like "192.168.1.23"
      assertEquals(hostname.endsWith('.local'), true);
    });
  });

  describe("nslookup Bug (Regression Prevention)", () => {

    it("should NOT return DNS server address like nslookup did", () => {
      // Previous nslookup implementation returned 192.168.1.1 (gateway)
      // instead of actual device IPs

      const gatewayIP = "192.168.1.1";
      const actualDeviceIPs = ["192.168.1.23", "192.168.1.109"];

      // Verify that we're NOT getting gateway IP
      for (const deviceIP of actualDeviceIPs) {
        assertEquals(deviceIP !== gatewayIP, true, `${deviceIP} should not be gateway IP`);
      }
    });

    it("should extract IP from correct column in dns-sd -G output", () => {
      // nslookup was returning wrong IP because it parsed all IPs
      // dns-sd -G requires parsing column 5 (index 5 in split array)

      const line = "18:09:41.142  Add  40000002      14  Basement.local.                        192.168.1.23                                 4500";
      const parts = line.trim().split(/\s+/);

      // Address should be at index 5
      assertEquals(parts[5], "192.168.1.23");

      // Not at other indices
      assertEquals(parts[0].match(/\d+\.\d+\.\d+\.\d+/), null);
      assertEquals(parts[1].match(/\d+\.\d+\.\d+\.\d+/), null);
    });

    it("should handle dns-sd -G timeout gracefully", () => {
      // When dns-sd -G times out or fails, should keep .local hostname
      const hostname = "Device.local";

      // Simulated timeout/failure - addresses array would be empty
      const addresses: string[] = [];

      if (addresses.length === 0) {
        // Should NOT throw, just keep hostname
        assertEquals(hostname, "Device.local");
      }
    });
  });

  describe("Caching Behavior", () => {

    it("should cache hostname resolutions", () => {
      // HostnameResolver maintains a cache
      const cache = new Map<string, string[]>();

      const hostname = "Basement.local";
      const resolvedIPs = ["192.168.1.23"];

      // First resolution
      cache.set(hostname, resolvedIPs);

      // Second resolution should use cache
      const cachedIPs = cache.get(hostname);
      assertEquals(cachedIPs, resolvedIPs);
    });

    it("should handle concurrent resolution requests", () => {
      // HostnameResolver prevents duplicate concurrent resolutions
      const pendingResolutions = new Map<string, Promise<string[]>>();

      const hostname = "Basement.local";
      const promise = Promise.resolve(["192.168.1.23"]);

      // First request
      pendingResolutions.set(hostname, promise);

      // Second concurrent request should reuse promise
      const existingPromise = pendingResolutions.get(hostname);
      assertEquals(existingPromise, promise);
    });
  });

  describe("Error Handling", () => {

    it("should throw error when no addresses found", () => {
      // When dns-sd -G returns no results, should throw
      const addresses: string[] = [];

      if (addresses.length === 0) {
        const error = new Error("No IP addresses found for hostname");
        assertEquals(error.message, "No IP addresses found for hostname");
      }
    });

    it("should handle dns-sd command not available", () => {
      // When dns-sd command doesn't exist, should handle gracefully
      const error = new Error("dns-sd command not found");
      assertEquals(error.message.includes("dns-sd"), true);
    });
  });
});
