const memoryStorage = new Map<string, string>();
const sessionOnly = new Set<string>();

const getBrowserStorage = (): Storage | null => {
  if (typeof window === 'undefined') return null;

  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

export interface SelectionStore {
  accepts(key: string): boolean;
  read(key: string): string | null;
  write(key: string, value: string | null): boolean;
}
let account: SelectionStore | undefined;
export function bindSelections(store?: SelectionStore) { account = store; }

const readRawValue = (key: string): string | null => {
  if (account?.accepts(key)) return account.read(key);
  const browserStorage = getBrowserStorage();

  if (browserStorage) {
    try {
      const browserValue = browserStorage.getItem(key);
      if (sessionOnly.has(key)) return memoryStorage.get(key) ?? null;
      if (browserValue === null) {
        memoryStorage.delete(key);
        return null;
      }

      memoryStorage.set(key, browserValue);
      return browserValue;
    } catch {
      // El respaldo en memoria mantiene la sesión si el navegador bloquea el almacenamiento.
    }
  }

  return memoryStorage.get(key) ?? null;
};

const writeRawValue = (key: string, value: string): boolean => {
  if (account?.accepts(key)) return account.write(key, value);
  memoryStorage.set(key, value);

  try {
    const browserStorage = getBrowserStorage();
    if (!browserStorage) { sessionOnly.add(key); return false; }
    browserStorage.setItem(key, value);
    sessionOnly.delete(key);
    return true;
  } catch {
    // La aplicación continúa operativa con el respaldo en memoria.
    sessionOnly.add(key);
    return false;
  }
};

export const storage = {
  getString(key: string, fallback: string | null = null): string | null {
    return readRawValue(key) ?? fallback;
  },

  setString(key: string, value: string): boolean {
    return writeRawValue(key, value);
  },

  getJson<T>(key: string, fallback: T): T {
    const value = readRawValue(key);
    if (value === null) return fallback;

    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  },

  setJson<T>(key: string, value: T): boolean {
    try {
      return writeRawValue(key, JSON.stringify(value));
    } catch {
      // Un valor no serializable no debe interrumpir la aplicación.
      return false;
    }
  },

  isSessionOnly(key: string): boolean { return sessionOnly.has(key); },

  remove(key: string): void {
    if (account?.accepts(key)) { account.write(key, null); return; }
    memoryStorage.delete(key);

    try {
      const browserStorage = getBrowserStorage();
      if (!browserStorage) { sessionOnly.add(key); return; }
      browserStorage.removeItem(key);
      sessionOnly.delete(key);
    } catch {
      // La clave ya se ha retirado del respaldo en memoria.
      sessionOnly.add(key);
    }
  },
};

export type StorageService = typeof storage;

// Fail closed when preparing a migration. A missing durable copy is not an empty selection.
export function durableSnapshot(accept: (key: string) => boolean): Record<string, string> {
  const source = getBrowserStorage();
  if (!source || [...sessionOnly].some(accept)) throw Error('Personal storage unavailable');
  const raw: Record<string, string> = {};
  const length = source.length;
  for (let i = 0; i < length; i++) {
    const key = source.key(i);
    if (key === null) throw Error('Storage changed');
    if (!accept(key)) continue;
    const value = source.getItem(key);
    if (value === null) throw Error('Storage changed');
    raw[key] = value;
  }
  if (length !== source.length || Object.keys(raw).some(key => source.getItem(key) !== raw[key])) {
    throw Error('Storage changed');
  }
  return raw;
}
