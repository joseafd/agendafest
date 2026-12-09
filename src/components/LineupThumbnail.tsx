import { useEffect, useRef, useState } from 'react';

export function LineupThumbnail({ src, width, height }: { src: string; width?: number; height?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    if (typeof IntersectionObserver === 'undefined') { setShouldLoad(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.15)) return;
      observer.disconnect();
      setShouldLoad(true);
    }, { threshold: 0.15 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <span ref={ref} className="af-catalog-artist-photo" aria-hidden="true">
      {!failed && shouldLoad && <img src={src} alt="" width={width} height={height}
        decoding="async" loading="lazy" onError={() => setFailed(true)} />}
    </span>
  );
}
