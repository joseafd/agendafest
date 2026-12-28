import { render, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { FavoriteReminderManager } from '../../src/components/FavoriteReminderManager';
import { agendaFestData } from '../../src/data/festivalData';
import { platform } from '../../src/services/platform';
import { storage } from '../../src/services/storage';
import { writeScheduledAgenda } from '../../src/services/agendaSelections';

it('programa al activar, actualiza un cambio de hora y cancela sin esperar al siguiente intervalo', async () => {
  const edition = agendaFestData['karm-ygeddon-metal-festival-2027'];
  const day = edition.days[0];
  const act = day.acts[0];
  const pref = 'af_favorite_reminders_enabled';
  vi.setSystemTime(new Date('2027-04-20T12:00:00Z'));
  vi.spyOn(platform,'isNativeApp').mockReturnValue(true);
  vi.spyOn(platform,'checkNotificationPermission').mockResolvedValue('granted');
  const sync = vi.spyOn(platform,'syncScheduledNotifications').mockResolvedValue(true);
  storage.setJson(pref,false);
  writeScheduledAgenda(edition.config.edicionId,[act.id]);
  const view = render(<FavoriteReminderManager editions={[edition]} language="es" />);
  try {
    await waitFor(() => expect(sync).toHaveBeenLastCalledWith([]));
    storage.setJson(pref,true);
    window.dispatchEvent(new Event('af:reminder-preference'));
    await waitFor(() => expect(sync).toHaveBeenLastCalledWith([expect.objectContaining({at:new Date('2027-04-29T09:55:00Z')})]));
    const moved = {...edition,days:[{...day,acts:[{...act,start:'12:15',startMinutes:15}]}]};
    view.rerender(<FavoriteReminderManager editions={[moved]} language="es" />);
    await waitFor(() => expect(sync).toHaveBeenLastCalledWith([expect.objectContaining({at:new Date('2027-04-29T10:00:00Z')})]));
    storage.setJson(pref,false);
    window.dispatchEvent(new Event('af:reminder-preference'));
    await waitFor(() => expect(sync).toHaveBeenLastCalledWith([]));
  } finally {
    view.unmount();
    storage.remove(pref);
    writeScheduledAgenda(edition.config.edicionId,[]);
    vi.restoreAllMocks();
    vi.useRealTimers();
  }
});
