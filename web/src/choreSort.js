// Multi-criteria order for the All chores and Room pages; the criteria live in the URL query `sort`.

export const SORT_KEYS = ["due", "importance", "room", "minutes"];
export const DEFAULT_SORT = [{ key: "due", desc: false }];

const VALUES = {
  due: (chore) => chore.nextDueAt ?? null, // ISO strings of one format compare as dates
  importance: (chore) => chore.importance ?? null,
  room: (chore) => chore.room?.name ?? null, // an orphan chore has no room copy
  minutes: (chore) => chore.minutes ?? null,
};

function compareBy({ key, desc }, a, b, collator) {
  const [first, second] = [VALUES[key](a), VALUES[key](b)];
  if (first === second) {
    return 0;
  }
  // Before the flip: a missing value is last in both directions (R4).
  if (first === null || second === null) {
    return first === null ? 1 : -1;
  }
  const order =
    key === "room" ? collator.compare(first, second) : first < second ? -1 : 1;
  return desc ? -order : order;
}

// `locale` is the UI language: room names and titles compare as its readers expect (R5).
export function sortChores(chores, criteria, locale) {
  const collator = new Intl.Collator(locale); // one per call, not one per comparison
  return [...chores].sort((a, b) => {
    for (const criterion of criteria) {
      const order = compareBy(criterion, a, b, collator);
      if (order !== 0) {
        return order;
      }
    }
    return collator.compare(a.title ?? "", b.title ?? ""); // full ties: title, ascending (R4)
  });
}

// `?sort=a&sort=b` gives an array: only the first value counts. Unknown and repeated keys are
// dropped (the first occurrence wins; `keys` lists the valid ones), and nothing valid falls back to the default (R8).
export function parseSort(value, keys = SORT_KEYS) {
  const text = Array.isArray(value) ? value[0] : value;
  const criteria = [];
  for (const part of String(text ?? "").split(",")) {
    const desc = part.startsWith("-");
    const key = desc ? part.slice(1) : part;
    if (keys.includes(key) && !criteria.some((c) => c.key === key)) {
      criteria.push({ key, desc });
    }
  }
  return criteria.length > 0 ? criteria : DEFAULT_SORT.map((c) => ({ ...c }));
}

export function formatSort(criteria) {
  return criteria.map(({ key, desc }) => (desc ? `-${key}` : key)).join(",");
}
