import { assertEquals } from "@std/assert";
import { AppleTV, discoverDevices } from "./mod.ts";

Deno.test("exports main AppleTV class", () => {
  assertEquals(typeof AppleTV, "function");
});

Deno.test("exports discoverDevices function", () => {
  assertEquals(typeof discoverDevices, "function");
});
