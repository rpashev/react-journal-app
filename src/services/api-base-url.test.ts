import { describe, expect, it } from "vitest";
import { normalizeApiBaseUrl } from "./api-base-url";

describe("the journal API base URL", () => {
  it.each([
    ["https://journal.example", "https://journal.example/"],
    [" https://journal.example/api/v1/// ", "https://journal.example/api/v1/"],
    ["http://localhost:3001/api/", "http://localhost:3001/api/"],
  ])("normalizes %s to %s", (value, expected) => {
    expect(normalizeApiBaseUrl(value)).toBe(expected);
  });

  it("explains how to configure a missing base URL", () => {
    expect(() => normalizeApiBaseUrl(undefined)).toThrow("Set VITE_API_BASE_URL");
  });

  it.each([
    "/api",
    "https://",
    "ftp://journal.example",
    "https://user:password@journal.example",
    "https://journal.example/api?key=value",
    "https://journal.example/api#",
  ])("rejects %s", (value) => {
    expect(() => normalizeApiBaseUrl(value)).toThrow("VITE_API_BASE_URL must be");
  });
});
