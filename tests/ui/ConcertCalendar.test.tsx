import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { agendaFestData } from '../../src/data/festivalData';
import { concertCalendar } from '../../src/services/concertCalendar';
import { CalendarReminders } from '../../src/components/CalendarReminders';
import { PersonalAgenda } from '../../src/components/PersonalPillars';

const edition = agendaFestData['karm-ygeddon-metal-festival-2027'];
const day = edition.days[0];
const first = day.acts[0];
const before = new Date('2027-04-20T12:00:00Z');

it('descarga desde Mi agenda toda la edición aunque se filtre por día y oculta el acceso en histórico', () => {
  vi.useFakeTimers();
  vi.setSystemTime(before);
  const second = edition.days[1].acts[0];
  localStorage.setItem('af_' + edition.config.edicionId + '_favorites', JSON.stringify([first.id, second.id]));
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const create = vi.fn((_blob: Blob) => 'blob:agenda');
  vi.stubGlobal('URL', class extends URL { static createObjectURL = create; static revokeObjectURL = vi.fn(); });
  const agenda = (today: string) => <PersonalAgenda active editions={[edition]} language="es"
    today={today} onOpen={vi.fn()} onExplore={vi.fn()} />;
  const open = () => fireEvent.click(screen.getByRole('button', {name: /2 actuaciones guardadas/}));
  try {
    const { rerender } = render(agenda('2027-04-20'));
    open();
    fireEvent.click(screen.getByRole('button', {name: /jueves.*29/i}));
    fireEvent.click(screen.getByRole('button', {name: /Descargar para Calendario · Toda la edición/}));
    expect(click).toHaveBeenCalledOnce();
    const expected = concertCalendar(edition, [first.id, second.id], before);
    expect(expected.count).toBe(2);
    expect(create.mock.calls[0][0].size).toBe(new Blob([expected.content]).size);
    fireEvent.click(screen.getByRole('button', {name: 'Volver a Mi agenda'}));
    rerender(agenda('2027-06-01'));
    fireEvent.click(screen.getByRole('button', {name: 'Histórico'}));
    open();
    expect(screen.queryByRole('button', {name: /Descargar para Calendario/})).toBeNull();
  } finally { click.mockRestore(); vi.unstubAllGlobals(); vi.useRealTimers(); }
});

it('genera una alerta por actuación, en UTC y sin duplicados', () => {
  const ids = edition.days.flatMap(d => d.acts.map(a => a.id));
  const {content,count,skipped} = concertCalendar(edition,[...ids,first.id,'unknown'],before);
  expect([count,skipped]).toEqual([41,1]);
  expect(content.match(/TRIGGER:-PT15M/g)).toHaveLength(41);
  expect(content).toContain('DTSTART:20270429T101000Z\r\nDTEND:20270429T104500Z');
  expect(content.endsWith('END:VCALENDAR\r\n')).toBe(true);
});

it('omite avisos ya vencidos y selecciones vacías', () => {
  expect(concertCalendar(edition,[first.id],new Date('2027-04-29T09:55:00Z')).content).toBe('');
  expect(concertCalendar(edition,[],before).content).toBe('');
});

it('conserva madrugada, caracteres acentuados y límites de línea sin inyectar eventos', () => {
  const act = {...first,start:'01:00',end:'02:00',band:'Ñ'.repeat(65) + ', Rock;\r\nBEGIN:VEVENT'};
  const {content} = concertCalendar({...edition,days:[{...day,acts:[act]}]},[act.id],before);
  expect(content).toContain('DTSTART:20270429T230000Z\r\nDTEND:20270430T000000Z');
  expect(content.split('\r\n').filter(line => line === 'BEGIN:VEVENT')).toHaveLength(1);
  expect(content.replace(/\r\n /g,'')).toContain('\\, Rock\\;\\nBEGIN:VEVENT');
  expect(content.split('\r\n').every(l => new TextEncoder().encode(l).length <= 75)).toBe(true);
});

it('permite descargar en iPhone sin pedir permiso web y explica la importación', () => {
  vi.useFakeTimers();
  vi.setSystemTime(before);
  const click = vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
  const create = vi.fn(()=> 'blob:agenda');
  const revoke = vi.fn();
  const original = URL;
  vi.stubGlobal('URL',class extends original { static createObjectURL=create; static revokeObjectURL=revoke; });
  try {
    render(<CalendarReminders edition={edition} selected={[first.id]} language="es" ios />);
    fireEvent.click(screen.getByRole('button',{name:/Descargar para Calendario/}));
    expect(click).toHaveBeenCalledOnce();
    expect(screen.getByRole('status').textContent).toContain('Mail');
    vi.advanceTimersByTime(60000);
    expect(revoke).toHaveBeenCalledWith('blob:agenda');
  } finally { click.mockRestore(); vi.unstubAllGlobals(); vi.useRealTimers(); }
});
