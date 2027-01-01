import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PilotFriends } from '../../src/components/PilotFriends';
import { friendsRequest, pendingFriend, state } from '../../src/services/pilotAccount';

vi.mock('../../src/services/pilotAccount',()=>({
  state:vi.fn(), friendsRequest:vi.fn(), pendingFriend:vi.fn(), clearFriend:vi.fn(),
  friendUrl:(token:string)=>'https://piloto.agendafest.app/#amigo='+token
}));
const empty={self:'Luis',friends:[],pending:[],created:null,token:null,preview:null};
const signed={email:'test@example.invalid',status:'',dirty:false,conflict:false};
afterEach(()=>{cleanup();vi.resetAllMocks();});

it('la visita sin sesión no consulta amistades',()=>{
  vi.mocked(state).mockReturnValue({...signed,email:undefined});
  render(<PilotFriends language="es"/>);
  expect(screen.getByText('Acceder a mi cuenta')).toBeTruthy();
  expect(friendsRequest).not.toHaveBeenCalled();
});
it('previsualiza y espera una acción explícita antes de aceptar',async()=>{
  vi.mocked(state).mockReturnValue(signed);
  vi.mocked(pendingFriend).mockReturnValue('abc');
  vi.mocked(friendsRequest).mockResolvedValueOnce({...empty,preview:'Ana'})
    .mockResolvedValueOnce({...empty,friends:[{alias:'Ana',id:'1'}]});
  render(<PilotFriends language="es"/>);
  await screen.findByText('Invitación de Ana');
  expect(friendsRequest).toHaveBeenCalledTimes(1);
  expect(friendsRequest).toHaveBeenCalledWith('ver','abc');
  fireEvent.click(screen.getByText('Aceptar'));
  await screen.findByText('Ana');
  expect(friendsRequest).toHaveBeenCalledWith('aceptar','abc');
  fireEvent.click(screen.getByText('Eliminar amistad'));
  expect(friendsRequest).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByText('Cancelar'));
  expect(screen.getByText('Ana')).toBeTruthy();
});
it('crea el QR local y retira el enlace al revocar',async()=>{
  vi.mocked(state).mockReturnValue(signed);
  vi.mocked(friendsRequest).mockResolvedValueOnce(empty)
    .mockResolvedValueOnce({...empty,token:'a'.repeat(64),created:'123',pending:[{id:'123',expires:'2027-01-03T00:00:00Z'}]})
    .mockResolvedValueOnce(empty);
  const {container}=render(<PilotFriends language="es"/>);
  fireEvent.click(await screen.findByText('Crear invitación'));
  await screen.findByText('Revocar');
  expect(container.querySelector('svg')).toBeTruthy();
  expect(container.querySelector('input')?.value).toBe('https://piloto.agendafest.app/#amigo='+'a'.repeat(64));
  fireEvent.click(screen.getByText('Revocar'));
  await waitFor(()=>expect(container.querySelector('input')).toBeNull());
  expect(friendsRequest).toHaveBeenCalledWith('revocar','123');
});
