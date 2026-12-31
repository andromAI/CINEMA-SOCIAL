import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';

export default function UfoHlsPlayer({ src, poster, title }: {
  src: string;
  poster?: string;
  title: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;
    setError('');

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src;
      return () => {
        video.pause();
        video.removeAttribute('src');
        video.load();
      };
    }

    if (!Hls.isSupported()) {
      setError('This browser does not support HLS playback.');
      return;
    }

    const hls = new Hls({ enableWorker: true, backBufferLength: 30 });
    hls.loadSource(src);
    hls.attachMedia(video);
    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (data.fatal) setError('Playback interrupted. Reload the page and try again.');
    });

    return () => {
      hls.destroy();
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }, [src]);

  return (
    <div style={{ width: '100%' }}>
      <video
        ref={videoRef}
        controls
        playsInline
        preload="metadata"
        poster={poster}
        aria-label={title}
        style={{ display: 'block', width: '100%', maxHeight: '72vh', aspectRatio: '16 / 9', background: '#000', borderRadius: 12 }}
      />
      {error && <p role="status" style={{ margin: '10px 0 0', color: '#e5a078', fontSize: 12 }}>{error}</p>}
    </div>
  );
}
