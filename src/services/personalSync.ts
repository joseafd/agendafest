// Local rehearsal only. No credentials, real accounts or network transport.
export type PersonalItem =
  | { kind: 'festival' | 'edition' | 'band'; id: string }
  | { kind: 'act' | 'announcement'; edition: string; id: string }
  | { kind: 'attendance'; id: string; choice: 'going' | 'interested' }
  | { kind: 'preferred'; id: string };

export function personalKey(item: PersonalItem) {
  if (!item.id.trim() || ('edition' in item && !item.edition.trim())) throw Error('Missing identity');
  if (item.kind === 'preferred') return '["preferred"]';
  return JSON.stringify('edition' in item ? [item.kind, item.edition, item.id] : [item.kind, item.id]);
}

type Value = PersonalItem | null;
type Row = { key: string; value: Value; version: number };
type Edit = { id: string; key: string; value: Value; base: number };
export type Replica = {
  schema: 1;
  user: string;
  device: string;
  cursor: number;
  rows: Map<string, Row>;
  pending: Edit[];
  conflicts: Map<string, Value>;
  backup?: Record<string, string>;
};

export function replica(user: string, device: string): Replica {
  if (!user.trim() || !device.trim()) throw Error('Missing account or device');
  return { schema: 1, user, device, cursor: 0, rows: new Map(), pending: [], conflicts: new Map() };
}

function equal(a: Value, b: Value) {
  if (!a || !b) return a === b;
  return personalKey(a) === personalKey(b) && a.id === b.id &&
    (a.kind !== 'attendance' || (b.kind === 'attendance' && a.choice === b.choice));
}

export function selection(state: Replica) {
  const view = new Map<string, Value>();
  for (const row of state.rows.values()) view.set(row.key, row.value);
  for (const op of state.pending) view.set(op.key, op.value);
  // Conflicted changes remain available for review. Keep confirmed deletions out of the agenda.
  return [...view.values()].filter((item): item is PersonalItem => item !== null)
    .sort((a, b) => personalKey(a).localeCompare(personalKey(b), 'en'));
}

// Keep queued operations immutable. An old request may already have reached the server.
function enqueue(state: Replica, key: string, value: Value) {
  if (state.conflicts.has(key)) throw Error('Resolve conflict first');
  const previous = state.pending.findLast(op => op.key === key);
  const remote = state.rows.get(key);
  const current = previous ? previous.value : remote?.value ?? null;
  if (equal(current, value)) return;
  const base = previous ? previous.base + 1 : remote?.version ?? 0;
  state.pending.push({ id: crypto.randomUUID(), key, value, base });
}

export function edit(state: Replica, item: PersonalItem, remove = false) {
  enqueue(state, personalKey(item), remove ? null : { ...item });
}

export function resolve(state: Replica, key: string, choice: 'local' | 'remote') {
  if (!state.conflicts.has(key)) throw Error('Missing conflict');
  const value = state.conflicts.get(key)!;
  state.conflicts.delete(key);
  if (choice === 'local') enqueue(state, key, value);
}

// Initial union is additive. A known deletion is never reversed by importing an old phone.
export function importOnce(state: Replica, snapshot: { items: PersonalItem[]; raw: Record<string, string> }) {
  if (state.backup) return;
  const keys = snapshot.items.map(personalKey);
  state.backup = { ...snapshot.raw };
  snapshot.items.forEach((item, index) => {
    const key = keys[index];
    if (state.rows.has(key) || state.conflicts.has(key) || state.pending.some(op => op.key === key)) return;
    edit(state, item);
  });
}

export interface SyncPort {
  apply(user: string, device: string, op: Readonly<Edit>): Row;
  changes(user: string, cursor: number): { cursor: number; rows: Row[] };
}

// Synchronous simulated transport. Do not hold an IndexedDB transaction across network I/O.
export function synchronize(state: Replica, port: SyncPort) {
  while (state.pending.length) {
    const op = state.pending[0];
    const row = port.apply(state.user, state.device, op);
    state.rows.set(op.key, row);
    state.pending.shift();
    if (equal(row.value, op.value)) continue;
    const latest = state.pending.findLast(next => next.key === op.key);
    const desired = latest ? latest.value : op.value;
    state.pending = state.pending.filter(next => next.key !== op.key);
    if (!equal(desired, row.value)) state.conflicts.set(op.key, desired);
  }
  const delta = port.changes(state.user, state.cursor);
  for (const row of delta.rows) {
    state.rows.set(row.key, row);
    if (state.conflicts.has(row.key) && equal(state.conflicts.get(row.key)!, row.value)) {
      state.conflicts.delete(row.key);
    }
  }
  state.cursor = delta.cursor;
}
