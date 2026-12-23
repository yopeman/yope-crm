import { describe, expect, it } from "vitest";
import {
  normalizeClientSchemaDefinitions,
  validateAndNormalizeClientInfo,
} from "@/lib/client-schema";

describe("client-schema", () => {
  it("normalizes schema definitions with unique keys and rejects invalid enums", () => {
    const invalid = normalizeClientSchemaDefinitions([
      { label: "Tier", type: "enum", options: [] },
    ]);
    expect(invalid.error).toContain("at least one option");

    const valid = normalizeClientSchemaDefinitions([
      { label: "Company Name", type: "string", isRequired: true },
      { label: "Company Name", type: "text" },
      { label: "Budget", type: "number", min: 100, max: 10000 },
      { label: "Tier", type: "enum", options: ["Starter", "Pro"] },
    ]);
    expect(valid.error).toBeUndefined();
    expect(valid.fields).toHaveLength(4);
    expect(valid.fields[0].key).toBe("company_name");
    expect(valid.fields[1].key).toBe("company_name_2");
  });

  it("validates, coerces, and applies defaults for dynamic client info", () => {
    const { fields } = normalizeClientSchemaDefinitions([
      { key: "company", label: "Company", type: "string", isRequired: true, min: 2 },
      { key: "budget", label: "Budget", type: "number", min: 50, max: 5000 },
      { key: "vip", label: "VIP", type: "bool" },
      { key: "tier", label: "Tier", type: "enum", options: ["Basic", "Pro"], defaultValue: "Basic" },
      { key: "email", label: "Email", type: "email" },
      { key: "website", label: "Website", type: "url" },
      { key: "renewal", label: "Renewal", type: "date" },
    ]);

    const bad = validateAndNormalizeClientInfo(fields, {
      company: "A",
      budget: 10,
      email: "not-an-email",
      website: "not-a-url",
      renewal: "invalid-date",
    });
    expect(Object.keys(bad.errors)).toEqual(
      expect.arrayContaining(["company", "budget", "email", "website", "renewal"])
    );

    const good = validateAndNormalizeClientInfo(fields, {
      company: "Acme Corp",
      budget: "2500",
      vip: true,
      email: "team@acme.com",
      website: "https://acme.com",
      renewal: "2026-12-31",
    });
    expect(good.errors).toEqual({});
    expect(good.data).toMatchObject({
      company: "Acme Corp",
      budget: 2500,
      vip: true,
      tier: "Basic",
      email: "team@acme.com",
      website: "https://acme.com",
    });
    expect(typeof good.data.renewal).toBe("string");
  });
});
