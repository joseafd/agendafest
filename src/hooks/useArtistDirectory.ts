import { useEffect, useState } from 'react';
import { loadArtistDirectory } from '../services/artistDirectory';
import type { ArtistDirectory } from '../services/artistDirectory';

export function useArtistDirectory(enabled = true) {
  const [directory, setDirectory] = useState<ArtistDirectory>();
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void loadArtistDirectory().then(result => { if (active) setDirectory(result); }).catch(() => {});
    return () => { active = false; };
  }, [enabled]);
  return directory;
}
