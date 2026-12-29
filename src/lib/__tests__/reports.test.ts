import { describe, expect, it } from "vitest";
import { isDateInReportRange, resolveReportDateRange } from "@/lib/reports";

describe("project reports date ranges", () => {
  const fixedNow = new Date("2026-12-23T15:00:00Z"); // Wednesday

  it("resolves today, week, and month presets in timezone", () => {
    const today = resolveReportDateRange("today", null, null, "UTC", fixedNow);
    expect(today.range).toEqual({
      preset: "today",
      from: "2026-12-23",
      to: "2026-12-23",
      label: "Today (2026-12-23)",
    });

    const week = resolveReportDateRange("week", null, null, "UTC", fixedNow);
    expect(week.range?.from).toBe("2026-12-21"); // Monday
    expect(week.range?.to).toBe("2026-12-27"); // Sunday

    const month = resolveReportDateRange("month", null, null, "UTC", fixedNow);
    expect(month.range?.from).toBe("2026-12-01");
    expect(month.range?.to).toBe("2026-12-31");
  });

  it("validates custom ranges and checks date membership", () => {
    const invalidOrder = resolveReportDateRange(
      "custom",
      "2026-12-25",
      "2026-12-20",
      "UTC",
      fixedNow
    );
    expect(invalidOrder.error).toContain("cannot be after");

    const invalidFormat = resolveReportDateRange(
      "custom",
      "not-a-date",
      "2026-12-20",
      "UTC",
      fixedNow
    );
    expect(invalidFormat.error).toContain("YYYY-MM-DD");

    const custom = resolveReportDateRange(
      "custom",
      "2026-12-01",
      "2026-12-15",
      "UTC",
      fixedNow
    );
    expect(custom.range).toEqual({
      preset: "custom",
      from: "2026-12-01",
      to: "2026-12-15",
      label: "Custom (2026-12-01 to 2026-12-15)",
    });

    expect(
      isDateInReportRange("2026-12-10T08:00:00Z", "2026-12-01", "2026-12-15", "UTC")
    ).toBe(true);
    expect(
      isDateInReportRange("2026-12-16T08:00:00Z", "2026-12-01", "2026-12-15", "UTC")
    ).toBe(false);
  });
});
