import { describe, expect, it } from "vitest";
import { groupClientFields } from "@/lib/client-field-groups";
import {
  normalizeClientFieldGroups,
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

  it("normalizes groups and orders fields inside each group with ungrouped fallback", () => {
    const { groups, error } = normalizeClientFieldGroups([
      { key: "g_billing", label: "Billing", order: 1 },
      { key: "g_contact", label: "Contact Info", order: 0 },
    ]);
    expect(error).toBeUndefined();
    expect(groups.map((g) => g.key)).toEqual(["g_billing", "g_contact"]);

    const { fields } = normalizeClientSchemaDefinitions([
      { key: "phone", label: "Phone", type: "phone", group: "g_contact", order: 1 },
      { key: "email", label: "Email", type: "email", group: "g_contact", order: 0 },
      { key: "vat", label: "VAT", type: "string", group: "g_billing", order: 0 },
      { key: "notes", label: "Notes", type: "text", order: 2 },
    ]);

    const sections = groupClientFields(fields, groups);
    expect(sections.map((s) => s.label)).toEqual([
      "Contact Info",
      "Billing",
      "Other Details",
    ]);
    expect(sections[0].fields.map((f) => f.key)).toEqual(["email", "phone"]);
    expect(sections[1].fields.map((f) => f.key)).toEqual(["vat"]);
    expect(sections[2].fields.map((f) => f.key)).toEqual(["notes"]);
  });
});
