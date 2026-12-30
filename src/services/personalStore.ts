import { replica, type Replica } from './personalSync';

// One snapshot per account/device. Writes serialize across tabs and commit the queue with the data.
export function openPersonalStore(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open('agendafest-personal-v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('replicas');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

export function updatePersonalStore(db: IDBDatabase, user: string, device: string,
  update: (state: Replica) => void): Promise<Replica> {
  return new Promise((resolve, reject) => {
    const key = [user, device];
    const tx = db.transaction('replicas', 'readwrite');
    const store = tx.objectStore('replicas');
    const request = store.get(key);
    let next: Replica;
    let failure: unknown;
    tx.onabort = () => reject(failure ?? tx.error ?? Error('Storage aborted'));
    tx.oncomplete = () => resolve(next);
    request.onsuccess = () => {
      try {
        next = request.result ?? replica(user, device);
        if (next.schema !== 1 || next.user !== user || next.device !== device) throw Error('Invalid snapshot');
        const result: unknown = update(next);
        if (result !== undefined || next.user !== user || next.device !== device) throw Error('Invalid update');
        store.put(next, key);
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
  });
}

export function forgetReplica(db: IDBDatabase, user: string, device: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('replicas', 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.objectStore('replicas').delete([user, device]);
  });
}

export function readPersonalStore(db: IDBDatabase, user: string, device: string): Promise<Replica> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('replicas', 'readonly');
    const request = tx.objectStore('replicas').get([user, device]);
    tx.onabort = () => reject(tx.error ?? Error('Storage aborted'));
    tx.oncomplete = () => {
      const state: Replica = request.result ?? replica(user, device);
      if (state.schema !== 1 || state.user !== user || state.device !== device) reject(Error('Invalid snapshot'));
      else resolve(state);
    };
  });
}
