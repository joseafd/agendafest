import { openPersonalStore, updatePersonalStore } from './personalStore';
import { edit, personalKey, replica, resolve, selection, synchronize, type Replica, type PersonalItem } from './personalSync';

// Development only. Neither profile is an authenticated identity.
export type Profile = 'Ana' | 'Luis';
export type Action = 'open' | 'toggle' | 'differences' | 'clear' |
  { key: string; version: number; local: string; choice: 'local' | 'remote' };

const concert: PersonalItem = { kind: 'act', id: 'Concierto del sábado', edition: 'Festival de ejemplo' };
const visit = { kind: 'attendance', id: 'Festival de ejemplo', choice: 'going' } as const satisfies PersonalItem;

export function advance(local: Replica, server: Replica, online: boolean, action: Action) {
  if (local.user !== server.user || local.device === server.device) throw Error('Wrong profile');
  if (action === 'clear') {
    if (local.pending.length || local.conflicts.size) throw Error('pending');
    return;
  }
  if (action === 'toggle') {
    edit(local, concert, selection(local).some(item => personalKey(item) === personalKey(concert)));
  } else if (typeof action === 'object') {
    if (local.rows.get(action.key)?.version !== action.version ||
      JSON.stringify(local.conflicts.get(action.key)) !== action.local) throw Error('stale');
    resolve(local, action.key, action.choice);
  } else if (action === 'differences') {
    if (!online || local.pending.length || local.conflicts.size) throw Error('pending');
    // Simulate concurrent changes from the other device without touching any real selections.
    for (const value of [visit, concert]) {
      const key = personalKey(value);
      const version = (server.rows.get(key)?.version ?? 0) + 1;
      server.rows.set(key, { key, version, value: value.kind === 'act' ? null : { ...visit, choice: 'interested' } });
      server.cursor++;
      local.conflicts.set(key, value);
    }
  }
  if (!online) return;
  synchronize(local, {
    apply(user, device, op) {
      if (user !== server.user || device !== local.device) throw Error('Wrong profile');
      const old = server.rows.get(op.key);
      if (old && old.version !== op.base) return old;
      if (!old && op.base) throw Error('Missing history');
      const row = { key: op.key, version: op.base + 1, value: op.value };
      server.rows.set(op.key, row);
      server.cursor++;
      return row;
    },
    changes() { return { cursor: server.cursor, rows: [...server.rows.values()] }; },
  });
}

// Commit both sides of the simulation or neither. No network work inside this transaction.
export async function runSession(profile: Profile, online: boolean, action: Action): Promise<Replica> {
  const user = 'test:session:' + profile;
  const db = await openPersonalStore(window.indexedDB);
  try {
    if (!online && action !== 'clear') {
      return await updatePersonalStore(db, user, 'browser', local => {
        advance(local, replica(user, 'account'), false, action);
      });
    }
    return await new Promise<Replica>((done, fail) => {
      const tx = db.transaction('replicas', 'readwrite');
      const store = tx.objectStore('replicas');
      const browser = store.get([user, 'browser']);
      const account = store.get([user, 'account']);
      let result: Replica;
      let error: unknown;
      tx.oncomplete = () => done(result);
      tx.onabort = () => fail(error ?? tx.error ?? Error('Storage aborted'));
      account.onsuccess = () => {
        try {
          const local: Replica = browser.result ?? replica(user, 'browser');
          const server: Replica = account.result ?? replica(user, 'account');
          if (local.schema !== 1 || server.schema !== 1 || local.user !== user || server.user !== user ||
              local.device !== 'browser' || server.device !== 'account') throw Error('Invalid snapshot');
          advance(local, server, online, action);
          if (action === 'clear') {
            store.delete([user, 'browser']);
          } else {
            store.put(local, [user, 'browser']);
            store.put(server, [user, 'account']);
          }
          result = local;
        } catch (reason) {
          error = reason;
          tx.abort();
        }
      };
    });
  } finally { db.close(); }
}
