import { useEffect, useState } from 'react';
import type { ImgHTMLAttributes, SyntheticEvent } from 'react';

const WORKER = 'https://ovean-trailer.shabestaniarmia6.workers.dev/api/tmdb-image';

function workerFallback(source: string): string | null {
  try {
    const url = new URL(source, window.location.href);
    if (url.hostname !== 'image.tmdb.org') return null;
    const match = url.pathname.match(/^\/t\/p\/([^/]+)(\/.*)$/);
    if (!match) return null;
    return WORKER + '?size=' + encodeURIComponent(match[1]) + '&path=' + encodeURIComponent(match[2]);
  } catch { return null; }
}

export default function TmdbImage(props: ImgHTMLAttributes<HTMLImageElement>) {
  const { src, onError, ...rest } = props;
  const [usingFallback, setUsingFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setUsingFallback(false); setFailed(false); }, [src]);
  const fallback = typeof src === 'string' ? workerFallback(src) : null;
  const handleError = (event: SyntheticEvent<HTMLImageElement>) => {
    if (!usingFallback && fallback) {
      setUsingFallback(true);
      event.currentTarget.src = fallback;
      return;
    }
    if (onError) onError(event);
    else setFailed(true);
  };
  if (failed) return null;
  return <img {...rest} src={usingFallback && fallback ? fallback : src} onError={handleError} />;
}
