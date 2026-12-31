import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { Info, Maximize, Pause, Play, Settings, Volume2, VolumeX, X } from 'lucide-react';

function clock(value: number) {
  if (!Number.isFinite(value) || value < 0) return '0:00';
  const seconds = Math.floor(value);
  return seconds >= 3600
    ? `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
    : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function UfoHlsPlayer({ src, poster, title, description, rating, genres, variant = 'cinematic' }: {
  src: string;
  poster?: string;
  title: string;
  description?: string;
  rating?: number;
  genres?: string[];
  variant?: 'cinematic' | 'trailer';
}) {
  const shellRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;
    setError('');
    const isHls = /\.m3u8(?:$|[?#])/i.test(src);
    if (!isHls) {
      video.src = src;
      return () => { video.pause(); video.removeAttribute('src'); video.load(); };
    }
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src;
      return () => { video.pause(); video.removeAttribute('src'); video.load(); };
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
    return () => { hls.destroy(); video.pause(); video.removeAttribute('src'); video.load(); };
  }, [src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onTime = () => setCurrent(video.currentTime || 0);
    const onDuration = () => setDuration(Number.isFinite(video.duration) ? video.duration : 0);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    video.addEventListener('timeupdate', onTime);
    video.addEventListener('durationchange', onDuration);
    video.addEventListener('loadedmetadata', onDuration);
    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    return () => {
      video.removeEventListener('timeupdate', onTime);
      video.removeEventListener('durationchange', onDuration);
      video.removeEventListener('loadedmetadata', onDuration);
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
    };
  }, []);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => setError('Playback could not start. Please try again.'));
    else video.pause();
  };
  const seek = (value: number) => {
    const video = videoRef.current;
    if (video && duration) video.currentTime = Math.max(0, Math.min(duration, value));
  };
  const toggleFullscreen = () => {
    const shell = shellRef.current;
    const video = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!shell) return;
    if (document.fullscreenElement) { void document.exitFullscreen(); return; }
    if (shell.requestFullscreen) {
      void shell.requestFullscreen().catch(() => video?.webkitEnterFullscreen?.());
      return;
    }
    video?.webkitEnterFullscreen?.();
  };
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = volume;
    video.muted = muted;
  }, [volume, muted]);

  const shownVolume = muted ? 0 : volume;

  return (
    <div className={`movean-cinema-stage ${variant === 'trailer' ? 'movean-player-trailer' : ''}`}>
      <div className="movean-player-shell" ref={shellRef}>
        <video ref={videoRef} playsInline preload="metadata" poster={poster} aria-label={title} onClick={togglePlay} />
        <div className="movean-player-shade" />
        {!infoOpen && <div className="movean-player-top">
          <div className="movean-player-heading">
            <h3>{title}</h3>
            <div className="movean-player-meta">
              {rating != null && <span className="movean-player-rating">★ {rating.toFixed(1)} <small>/ 10</small></span>}
              {genres?.length ? <span>{genres.slice(0, 3).join(' · ')}</span> : <span>MOVEAN VIDEO</span>}
            </div>
          </div>
          <button type="button" className="movean-player-info" onClick={() => setInfoOpen(true)} aria-label="Movie information" aria-expanded={infoOpen}><Info size={19}/></button>
        </div>}
        {infoOpen && <button type="button" className="movean-player-info movean-player-info-close" onClick={() => setInfoOpen(false)} aria-label="Close movie information"><X size={19}/></button>}
        <button type="button" className="movean-player-center" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? <Pause size={27} fill="currentColor"/> : <Play size={29} fill="currentColor"/>}
        </button>
        <div className="movean-player-controls">
          <button type="button" className="movean-player-icon" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? <Pause size={18}/> : <Play size={18}/>}
          </button>
          <div className="movean-player-timeline-wrap" onMouseLeave={() => setHoverTime(null)}>
            {hoverTime !== null && <span className="movean-player-tooltip" style={{ left: `${duration ? (hoverTime / duration) * 100 : 0}%` }}>{clock(hoverTime)}</span>}
            <input aria-label="Seek video" className="movean-player-timeline" type="range" min="0" max={duration || 100} step="0.1" value={Math.min(current, duration || 100)} onChange={event => seek(Number(event.target.value))} onMouseMove={event => { const rect = event.currentTarget.getBoundingClientRect(); setHoverTime((Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))) * duration); }} style={{ background: `linear-gradient(to right,#78d8ef 0%,#78d8ef ${duration ? (current / duration) * 100 : 0}%,#62676d ${duration ? (current / duration) * 100 : 0}%,#62676d 100%)` }}/>
          </div>
          <span className="movean-player-time">{clock(current)} <i>/</i> {clock(duration)}</span>
          <div className="movean-player-volume">
            <button type="button" className="movean-player-icon" onClick={() => setMuted(value => !value)} aria-label={muted ? 'Unmute' : 'Mute'}>{shownVolume === 0 ? <VolumeX size={18}/> : <Volume2 size={18}/>}</button>
            <input aria-label="Volume" type="range" min="0" max="1" step="0.01" value={shownVolume} onChange={event => { const next = Number(event.target.value); setVolume(next); setMuted(next === 0); if (videoRef.current) videoRef.current.volume = next; }}/>
          </div>
          <div className="movean-player-settings-wrap">
            <button type="button" className="movean-player-icon" onClick={() => setSettingsOpen(value => !value)} aria-label="Playback settings"><Settings size={19}/></button>
            {settingsOpen && <div className="movean-player-settings"><strong>Playback speed</strong>{[0.5,0.75,1,1.25,1.5,2].map(value=><button type="button" key={value} className={speed===value?'active':''} onClick={()=>{setSpeed(value);if(videoRef.current)videoRef.current.playbackRate=value;setSettingsOpen(false);}}>{value===1?'Normal':`${value}×`}</button>)}</div>}
          </div>
          <button type="button" className="movean-player-icon" onClick={toggleFullscreen} aria-label="Fullscreen"><Maximize size={18}/></button>
        </div>
        {infoOpen && <div className="movean-player-info-panel"><strong>{title}</strong>{rating != null && <span>★ {rating.toFixed(1)} / 10</span>}{genres?.length ? <span>{genres.join(' · ')}</span> : null}{description && <p>{description}</p>}</div>}
        {error && <div className="movean-player-error" role="status">{error}</div>}
      </div>
    </div>
  );
}
