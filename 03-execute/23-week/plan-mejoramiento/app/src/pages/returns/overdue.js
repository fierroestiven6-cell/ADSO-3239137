/**
 * A return is overdue after its due calendar date has passed in UTC.
 * API dates are ISO-8601 UTC timestamps; comparing YYYY-MM-DD avoids local
 * timezone offsets turning an item due today into an overdue item.
 */
export function isOverdueItem(item, now = new Date()) {
  if (!item?.due_at || item.returned_at) return false;

  const dueAt = new Date(item.due_at);
  if (Number.isNaN(dueAt.getTime())) return false;

  const dueDate = dueAt.toISOString().slice(0, 10);
  const todayUtc = now.toISOString().slice(0, 10);
  return dueDate < todayUtc;
}
