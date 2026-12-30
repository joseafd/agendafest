import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import SessionTrial from '../../src/components/PersonalMigration';
import { replica, selection, type Replica } from '../../src/services/personalSync';
import { storage } from '../../src/services/storage';
import * as trial from '../../src/services/sessionTrial';

const copies = new Map<string, Replica>();
const click = async (text: string) => fireEvent.click(await screen.findByText(text));
const start = () => render(<SessionTrial close={vi.fn()} />);

beforeEach(() => {
  copies.clear();
  vi.spyOn(trial, 'runSession').mockImplementation(async (user, online, action) => {
    const local = structuredClone(copies.get(user) ?? replica(user, 'browser'));
    const server = structuredClone(copies.get(user + '-server') ?? replica(user, 'account'));
    trial.advance(local, server, online, action);
    if (action === 'clear') copies.delete(user);
    else copies.set(user, local);
    copies.set(user + '-server', server);
    return local;
  });
});

it('recovers confirmed data after cache removal without importing anonymous data', async () => {
  storage.setJson('af_followed_festivals', ['Anonymous']);
  start();
  await click('Entrar como Ana');
  await click('Guardar concierto');
  await click('Borrar copia del dispositivo');
  await click('Confirmar borrado y salir');
  await click('Entrar como Luis');
  await screen.findByText('Sin selecciones guardadas');
  expect(copies.has('Ana')).toBe(false);
  await click('Cerrar sesión');
  await click('Entrar como Ana');
  await screen.findByText('Concierto del sábado · Guardado');
  expect(selection(copies.get('Ana')!)).toHaveLength(1);
  expect(storage.getString('af_followed_festivals')).toBe('["Anonymous"]');
});

it('persists offline edits through closure, reconnects once and respects deletions', async () => {
  const view = start();
  await click('Entrar como Ana');
  await click('Simular pérdida de cobertura');
  await click('Guardar concierto');
  await screen.findByText(/Pendientes de envío: 1/);
  expect(screen.queryByText('Borrar copia del dispositivo')).toBeNull();
  expect(selection(copies.get('Ana-server')!)).toEqual([]);
  view.unmount();
  start();
  await click('Entrar como Ana');
  await screen.findByText('Concierto del sábado · Guardado');
  expect(copies.get('Ana-server')!.cursor).toBe(1);
  await click('Simular pérdida de cobertura');
  await click('Quitar concierto');
  await click('Recuperar cobertura');
  await screen.findByText(/Con conexión simulada/);
  await click('Cerrar sesión');
  await click('Entrar como Ana');
  await screen.findByText('Sin selecciones guardadas');
  expect(copies.get('Ana-server')!.cursor).toBe(2);
});

it('persists both conflict choices across sessions', async () => {
  start();
  await click('Entrar como Ana');
  await click('Simular diferencias entre dispositivos');
  await click('Este dispositivo · Voy');
  await screen.findByText('Diferencias pendientes · 1');
  await click('Otro dispositivo · Eliminado');
  await click('Cerrar sesión');
  await click('Entrar como Ana');
  await screen.findByText('Festival de ejemplo · Voy');
  expect(selection(copies.get('Ana-server')!)).toHaveLength(1);
});

it('rejects stale decisions and clearing a pending queue', () => {
  const local = replica('Ana', 'browser');
  const server = replica('Ana', 'account');
  trial.advance(local, server, true, 'differences');
  const [key, value] = [...local.conflicts][0];
  expect(() => trial.advance(local, server, true, {
    key, local: JSON.stringify(value), version: 0, choice: 'local',
  })).toThrow('stale');
  expect(() => trial.advance(local, server, true, 'clear')).toThrow('pending');
  expect(local.conflicts.size).toBe(2);
  expect(() => trial.advance(local, replica('Luis', 'account'), true, 'open')).toThrow('Wrong profile');
});

it('does not claim to save or lose the previous selection when quota is exhausted', async () => {
  start();
  await click('Entrar como Luis');
  await click('Guardar concierto');
  await screen.findByText('Quitar concierto');
  vi.mocked(trial.runSession).mockRejectedValueOnce(new DOMException('Full', 'QuotaExceededError'));
  await click('Quitar concierto');
  await screen.findByRole('alert');
  await click('Actualizar perfil');
  await screen.findByText('Concierto del sábado · Guardado');
});

it('ignores a delayed profile read after logout', async () => {
  vi.mocked(trial.runSession).mockReturnValueOnce(new Promise<Replica>(() => {}));
  start();
  await click('Entrar como Ana');
  await click('Cerrar sesión');
  await click('Entrar como Luis');
  await screen.findByText('Sin selecciones guardadas');
  expect(screen.queryByText('Perfil de Ana')).toBeNull();
});
