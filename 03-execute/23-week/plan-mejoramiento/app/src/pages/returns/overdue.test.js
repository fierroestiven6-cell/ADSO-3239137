import test from "node:test";
import assert from "node:assert/strict";
import { isOverdueItem } from "./overdue.js";

const now = new Date("2026-12-03T23:30:00.000Z");

test("only pending items due before today's UTC date are overdue", () => {
  assert.equal(isOverdueItem({ due_at: "2026-12-02T23:59:00.000Z", returned_at: null }, now), true);
  assert.equal(isOverdueItem({ due_at: "2026-12-02T08:00:00.000Z", returned_at: "2026-12-03T09:00:00.000Z" }, now), false);
  assert.equal(isOverdueItem({ due_at: "2026-12-04T00:00:00.000Z", returned_at: null }, now), false);
  assert.equal(isOverdueItem({ due_at: "2026-12-03T00:00:00.000Z", returned_at: null }, now), false);
  assert.equal(isOverdueItem({ due_at: "invalid", returned_at: null }, now), false);
});

test("date comparison is stable across local timezone boundaries", () => {
  const dueAtEndOfTodayUtc = { due_at: "2026-12-03T23:59:59.000Z", returned_at: null };
  assert.equal(isOverdueItem(dueAtEndOfTodayUtc, now), false);
});

test("overdue status is derived from each line rather than its aggregate loan status", () => {
  assert.equal(isOverdueItem({ due_at: "2026-12-02T12:00:00.000Z", returned_at: null, loan_status: "open" }, now), true);
  assert.equal(isOverdueItem({ due_at: "2026-12-05T12:00:00.000Z", returned_at: null, loan_status: "overdue" }, now), false);
});
