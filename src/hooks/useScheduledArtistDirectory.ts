import { useEffect, useState } from 'react';
import { loadArtistDirectory } from '../services/artistDirectory';

export function useScheduledArtistDirectory() {
  const [directory, setDirectory] = useState<Awaited<ReturnType<typeof loadArtistDirectory>>>();
  useEffect(() => {
    let active = true;
    void loadArtistDirectory().then(result => { if (active) setDirectory(result); }).catch(() => {});
    return () => { active = false; };
  }, []);
  return directory;
}
