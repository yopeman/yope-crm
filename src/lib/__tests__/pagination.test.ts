import { describe, expect, it } from "vitest";
import {
  buildPaginationMeta,
  paginateArray,
  parsePaginationParams,
} from "@/lib/pagination";

describe("pagination helpers", () => {
  it("parses page and limit params safely with bounds", () => {
    const defaults = parsePaginationParams(new URLSearchParams(), 15, 100);
    expect(defaults).toEqual({ page: 1, limit: 15, skip: 0 });

    const invalid = parsePaginationParams(
      new URLSearchParams("page=-3&limit=999"),
      15,
      50
    );
    expect(invalid).toEqual({ page: 1, limit: 50, skip: 0 });

    const valid = parsePaginationParams(
      new URLSearchParams("page=3&limit=20"),
      15,
      100
    );
    expect(valid).toEqual({ page: 3, limit: 20, skip: 40 });
  });

  it("clamps page to totalPages and slices arrays accurately", () => {
    const items = Array.from({ length: 23 }, (_, i) => i + 1);

    const p2 = paginateArray(items, 2, 10);
    expect(p2.items).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    expect(p2.pagination).toEqual({
      page: 2,
      limit: 10,
      total: 23,
      totalPages: 3,
      hasPrevPage: true,
      hasNextPage: true,
    });

    const outOfRange = paginateArray(items, 99, 10);
    expect(outOfRange.items).toEqual([21, 22, 23]);
    expect(outOfRange.pagination.page).toBe(3);
    expect(outOfRange.pagination.hasNextPage).toBe(false);

    expect(buildPaginationMeta(0, 1, 10)).toEqual({
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 1,
      hasPrevPage: false,
      hasNextPage: false,
    });
  });
});
