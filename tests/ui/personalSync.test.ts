import { describe, expect, it, vi } from 'vitest';
import { previewPersonalImport } from '../../src/services/personalImport';
import { edit, importOnce, personalKey, replica, resolve, selection, synchronize,
  type PersonalItem, type SyncPort } from '../../src/services/personalSync';
import { storage } from '../../src/services/storage';

function mockServer() {
  const accounts = new Map<string, SyncPort>();
  return (user: string) => {
    const existing = accounts.get(user);
    if (existing) return existing;
    type Row = ReturnType<SyncPort['apply']>;
    const rows = new Map<string, Row>();
    const receipts = new Map<string, Row>();
    let cursor = 0;
    const port: SyncPort = {
      apply(owner, device, op) {
        if (owner !== user) throw Error('Wrong account');
        const token = JSON.stringify([device, op.id]);
        const receipt = receipts.get(token);
        if (receipt) return receipt;
        const old = rows.get(op.key);
        if (old && old.version !== op.base) return old;
        const next = { key: op.key, value: op.value, version: op.base + 1 };
        rows.set(op.key, next);
        receipts.set(token, next);
        cursor++;
        return next;
      },
      changes(owner, since) {
        if (owner !== user) throw Error('Wrong account');
        return { cursor, rows: since === cursor ? [] : [...rows.values()] };
      },
    };
    accounts.set(user, port);
    return port;
  };
}

const gig: PersonalItem = { kind: 'act', id: 'sylosis', edition: 'k27' };
const other: PersonalItem = { kind: 'act', id: 'fury', edition: 'k27' };
const going: PersonalItem = { kind: 'attendance', id: 'k27', choice: 'going' };
const interested: PersonalItem = { kind: 'attendance', id: 'k27', choice: 'interested' };
const preview = () => previewPersonalImport(new Map([['k27', 'k']]));

describe('private import rehearsal', () => {
  it('keeps explicit editions, homonyms and different performances distinct', () => {
    storage.setJson('af_followed_editions', ['k27', 'unknown']);
    storage.setString('af_preferred_festival', 'k');
    storage.setJson('af_followed_bands_v1', ['one', 'two'].map(artistId => ({
      reference: { kind: 'directory', artistId, name: 'Same', editionId: 'k27' }, savedAt: 1,
    })));
    storage.setJson('af_k27_favorites', ['sylosis', 'sylosis', 'fury']);
    storage.setJson('af_k28_favorites', ['sylosis']);
    storage.setString('af_language', 'fr');
    const before = preview();
    expect(before.review).toEqual(['unknown']);
    expect(before.items.map(i => i.kind).sort()).toEqual(['act','act','act','band','band','edition','edition','festival','preferred']);
    expect(before.raw).not.toHaveProperty('af_language');
    const state = replica('ana', 'mobile');
    importOnce(state, before);
    importOnce(state, before);
    expect(state.pending).toHaveLength(9);
    expect(preview()).toEqual(before);
    expect(state.backup).toEqual(before.raw);
    storage.setJson('af_followed_festivals', []);
    storage.setJson('af_explicit_followed_editions', []);
    expect(preview().items.some(i => ['festival', 'edition'].includes(i.kind))).toBe(false);
  });

  it('deduplicates confirmed links, ignores cancelled or suspended acts and quarantines placeholders', () => {
    const base = { editionId: 'k27', festival: 'K', savedAt: 1 };
    const link = { day: '2027-04-29', stage: 'A', start: '22:05', end: '23:10', manual: false };
    const items = ['sylosis', 'cancelled', 'paused', 'announced', 'VERY SPECIAL GUEST'].map((name, i) => ({
      ...base, name, url: 'https://example.org/' + i,
      link: i < 3 ? { ...link, actId: name, band: name, suspended: i === 2 } : undefined,
      cancelled: i === 1 ? 'https://example.org/cancel' : undefined,
    }));
    storage.setJson('af_agenda_announced_v1', { version: 1, items });
    storage.setJson('af_k27_favorites', ['sylosis', 'cancelled', 'paused']);
    expect(preview().items.map(i => i.kind)).toEqual(['act', 'announcement']);
    expect(preview().review).toHaveLength(3);
  });

  it('uses a verified identity across sources, never the display name', () => {
    storage.setJson('af_followed_bands_v1', ['a', 'b', 'c'].map(actId => ({
      reference: { kind: 'scheduled', editionId: 'k27', actId, name: 'Same' }, savedAt: 1,
    })));
    const directory = { findScheduled: (_name: string, _url: unknown, _edition: string, id: string) =>
      id === 'c' ? undefined : { id: 'verified' } };
    expect(preview().items).toHaveLength(3);
    const resolved = previewPersonalImport(new Map(), directory as Parameters<typeof previewPersonalImport>[1]);
    expect(resolved.items).toHaveLength(2);
  });

  it('maps only confirmed schedule aliases', () => {
    storage.setJson('af_sun-thunder-fest-2026_favorites',
      ['2026-08-27-SunStage-soen-7', '2026-08-29-SunStage-soen-4']);
    expect(preview().items).toHaveLength(1);
  });

  it.each(['af_k27_favorites', 'af_followed_bands_v1', 'af_agenda_announced_v1'])('preserves invalid %s', key => {
    storage.setString(key, '{');
    expect(preview).toThrow();
    expect(storage.getString(key)).toBe('{');
  });

  it('does not present a session-only write as durable', () => {
    const fail = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw Error('quota'); });
    try {
      expect(storage.setJson('af_k27_favorites', ['fury'])).toBe(false);
      expect(preview).toThrow('unavailable');
    } finally {
      fail.mockRestore();
      storage.remove('af_k27_favorites');
    }
  });
});

describe('two users and three devices', () => {
  it('merges independent changes after an outage, without crossing account boundaries', () => {
    const server = mockServer();
    const phone = replica('ana', 'phone'), tablet = replica('ana', 'tablet'), laptop = replica('dani', 'laptop');
    edit(phone, gig);
    edit(tablet, other);
    edit(laptop, interested);
    expect(() => synchronize(phone, server('dani'))).toThrow();
    expect(phone.pending).toHaveLength(1);
    expect(selection(phone)).toEqual([gig]);
    synchronize(tablet, server('ana'));
    synchronize(laptop, server('dani'));
    synchronize(phone, server('ana'));
    synchronize(tablet, server('ana'));
    expect(selection(phone)).toEqual(selection(tablet));
    expect(selection(phone)).toHaveLength(2);
    expect(selection(laptop)).toEqual([interested]);
    expect(() => synchronize(replica('dani','phone'), server('ana'))).toThrow();
  });

  it('replays a lost acknowledgement exactly once and keeps a subsequent offline change', () => {
    const port = mockServer()('ana'), phone = replica('ana', 'phone');
    edit(phone, gig);
    const lost: SyncPort = { ...port, apply(...args) { port.apply(...args); throw Error('offline'); } };
    expect(() => synchronize(phone, lost)).toThrow('offline');
    expect(phone.pending).toHaveLength(1);
    edit(phone, gig, true);
    synchronize(phone, port);
    expect(phone.cursor).toBe(2);
    expect(selection(phone)).toEqual([]);
    expect(phone.pending).toHaveLength(0);
  });

  it('does not resurrect a deletion on another device or when importing twice', () => {
    const port = mockServer()('ana'), a = replica('ana','a'), b = replica('ana','b');
    edit(a, gig);
    synchronize(a, port);
    edit(a, gig, true);
    synchronize(a, port);
    synchronize(b, port);
    importOnce(b, { items: [gig, other], raw: {} });
    synchronize(b, port);
    expect(selection(b)).toEqual([other]);
    expect(b.cursor).toBe(3);
  });

  it('quarantines an offline selection deleted elsewhere, while merging other changes', () => {
    const port = mockServer()('ana'), phone = replica('ana','phone'), old = replica('ana','old');
    edit(phone, gig);
    synchronize(phone, port);
    edit(old, gig);
    edit(old, other);
    edit(phone, gig, true);
    synchronize(phone, port);
    synchronize(old, port);
    expect(selection(old)).toEqual([other]);
    expect(old.conflicts.get(personalKey(gig))).toEqual(gig);
    resolve(old, personalKey(gig), 'remote');
    synchronize(old, port);
    expect(old.cursor).toBe(3);
  });

  it.each(['local','remote'] as const)('requires an explicit %s choice for concurrent attendance', choice => {
    const port = mockServer()('ana'), a = replica('ana','a'), b = replica('ana','b');
    edit(a, going);
    edit(b, interested);
    synchronize(a, port);
    synchronize(b, port);
    expect(b.conflicts.size).toBe(1);
    expect(() => edit(b, going)).toThrow();
    resolve(b, personalKey(going), choice);
    synchronize(b, port);
    synchronize(a, port);
    expect(selection(a)).toEqual([choice === 'local' ? interested : going]);
    expect(b.conflicts.size).toBe(0);
  });
});
