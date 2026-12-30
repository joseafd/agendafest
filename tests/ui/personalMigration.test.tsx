import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import PersonalMigration from '../../src/components/PersonalMigration';
import { replica, selection, type Replica } from '../../src/services/personalSync';
import { storage } from '../../src/services/storage';
import * as store from '../../src/services/personalStore';

const editions = [];
const copies = new Map<string, Replica>();
const click = async (name: string) => fireEvent.click(await screen.findByText(name));

beforeEach(() => {
  copies.clear();
  vi.spyOn(store, 'openPersonalStore').mockResolvedValue({ close() {} } as IDBDatabase);
  vi.spyOn(store, 'readPersonalStore').mockImplementation(async (_, user, device) =>
    structuredClone(copies.get(user) ?? replica(user, device)));
  vi.spyOn(store, 'updatePersonalStore').mockImplementation(async (_, user, device, change) => {
    const next = structuredClone(copies.get(user) ?? replica(user, device));
    change(next);
    copies.set(user, structuredClone(next));
    return next;
  });
  storage.setJson('af_followed_festivals', ['Metal Fest']);
});

it('previews without writing and allows cancellation', async () => {
  const close = vi.fn();
  render(<PersonalMigration editions={editions} close={close} />);
  await click('Festivales (1)');
  expect(screen.getByText('Metal Fest')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Guardar copia local' }).hasAttribute('disabled')).toBe(true);
  await click('Cancelar');
  expect(close).toHaveBeenCalledOnce();
  expect(copies.size).toBe(0);
});

it('requires a new review after a change, verifies storage and never reimports', async () => {
  const view = <PersonalMigration editions={editions} close={vi.fn()} />;
  const first = render(view);
  await click('Estos datos son míos');
  storage.setJson('af_followed_festivals', ['Rock Fest']);
  await click('Guardar copia local');
  expect((await screen.findByRole('alert')).textContent).toContain('han cambiado');
  expect(copies.size).toBe(0);
  await click('Volver a revisar');
  await click('Estos datos son míos');
  await click('Guardar copia local');
  await screen.findByText(/Copia local verificada/);
  expect(selection([...copies.values()][0])).toEqual([{ kind: 'festival', id: 'Rock Fest' }]);
  first.unmount();
  render(view);
  await screen.findByText(/Copia local verificada/);
  expect(store.updatePersonalStore).toHaveBeenCalledTimes(2);
  expect(storage.getString('af_followed_festivals')).toEqual('["Rock Fest"]');
});

it('resolves both directions independently and keeps the example isolated', async () => {
  render(<PersonalMigration editions={editions} close={vi.fn()} />);
  await click('Probar con dos dispositivos ficticios');
  await click('Este dispositivo · Voy');
  await screen.findByText('Diferencias pendientes · 1');
  await click('Otro dispositivo · Eliminado');
  await screen.findByText('Todas las diferencias resueltas');
  expect(selection([...copies.values()][0])).toEqual([{ kind: 'attendance', id: 'Festival de ejemplo', choice: 'going' }]);
  await click('Volver a mis datos');
  await screen.findByText('Metal Fest');
  expect(copies.size).toBe(1);
});

it('rejects a stale conflict and keeps the newer revision', async () => {
  render(<PersonalMigration editions={editions} close={vi.fn()} />);
  await click('Probar con dos dispositivos ficticios');
  await screen.findByText('Diferencias pendientes · 2');
  const current = [...copies.values()][0];
  for (const row of current.rows.values()) row.version++;
  await click('Otro dispositivo · Me interesa');
  await screen.findByRole('alert');
  expect(current.conflicts.size).toBe(2);
});

it('does not confirm a failed transaction', async () => {
  vi.mocked(store.updatePersonalStore).mockRejectedValueOnce(Error('quota'));
  render(<PersonalMigration editions={editions} close={vi.fn()} />);
  await click('Estos datos son míos');
  await click('Guardar copia local');
  await screen.findByRole('alert');
  expect(screen.queryByText(/Copia local verificada/)).toBeNull();
  expect(copies.size).toBe(0);
});
