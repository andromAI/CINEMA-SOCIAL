import { useRef, useState } from 'react';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import { supabase } from './supabase';
import { uploadMoveanVideo } from './api';
import type { MediaType } from './types';

type Props = {
  onUploaded: (playerUrl: string) => void;
  mediaId: number;
  mediaType: MediaType;
  title: string;
  kind?: 'movie' | 'trailer';
};

export default function VideoUploader({ onUploaded, mediaId, mediaType, title, kind = 'movie' }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const ffmpegRef = useRef<FFmpeg | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [quality, setQuality] = useState<'720'|'480'>('720');

  const getEncoder = async () => {
    if (ffmpegRef.current?.loaded) return ffmpegRef.current;
    const ffmpeg = new FFmpeg();
    ffmpeg.on('progress', ({ progress: value }) => setProgress(Math.max(0, Math.min(65, Math.round(value * 65)))));
    const base = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm';
    await ffmpeg.load({
      coreURL: await toBlobURL(base + '/ffmpeg-core.js', 'text/javascript'),
      wasmURL: await toBlobURL(base + '/ffmpeg-core.wasm', 'application/wasm'),
    });
    ffmpegRef.current = ffmpeg;
    return ffmpeg;
  };

  const processUpload = async (file?: File) => {
    if (!file || !supabase || busy) return;
    if (!file.type.startsWith('video/')) { setStatus('Please select a video file.'); return; }
    if (file.size > 1024 * 1024 * 1024) { setStatus('The source file is over 1 GB. Choose a smaller source file.'); return; }
    if (!mediaId || !title.trim()) { setStatus('Select a TMDB title before uploading.'); return; }
    setBusy(true); setProgress(0); setStatus('Preparing video compressor…');
    let ffmpeg: FFmpeg | null = null;
    let stage = 'initializing';
    const inputName = 'movean-input.' + ((file.name.split('.').pop() || 'mp4').replace(/[^a-z0-9]/gi, '') || 'mp4');
    const outputName = 'movean-output.mp4';
    try {
      stage = 'checking-session';
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session?.access_token) throw new Error('Please sign in again before uploading.');
      const token = sessionData.session.access_token;
      stage = 'loading-ffmpeg';
      ffmpeg = await getEncoder();
      setStatus('Compressing to MP4 · H.264…');
      stage = 'reading-source-video';
      await ffmpeg.writeFile(inputName, await fetchFile(file));
      const maxWidth = quality === '720' ? '1280' : '854';
      stage = 'encoding-mp4-h264';
      const encodeExitCode = await ffmpeg.exec(['-i', inputName, '-vf', `scale='min(${maxWidth},iw)':-2`, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', quality === '720' ? '29' : '31', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', outputName]);
      if (encodeExitCode !== 0) throw new Error(`FFMPEG_EXIT_CODE_${encodeExitCode}`);
      stage = 'reading-compressed-video';
      const bytes = await ffmpeg.readFile(outputName);
      const compressed = new Blob([new Uint8Array(bytes as Uint8Array)], { type: 'video/mp4' });
      if (compressed.size > 95 * 1024 * 1024) {
        throw new Error('COMPRESSED_VIDEO_OVER_95_MB: choose 480p or a shorter video. Cloudflare limits a single upload request to 100 MB.');
      }
      const baseName = file.name.replace(/[^a-z0-9._-]/gi, '-').replace(/\.[^.]+$/, '').slice(0, 70) || 'video';
      setStatus(`Uploading MP4 to UFOLOAD through MOVEAN Worker · ${(compressed.size / 1024 / 1024).toFixed(1)} MB…`);
      setProgress(68);
      stage = 'uploading-video-to-ufoload';
      const uploaded = await uploadMoveanVideo(compressed, {
        filename: baseName + '.mp4',
        title,
        type: mediaType,
        id: mediaId,
        rightsConfirmed: true,
        kind,
      }, token);
      if (!uploaded.playerUrl) throw new Error('UFOLOAD accepted the file but did not return a player ID. Check the UFOLOAD file response.');
      setProgress(95);
      setStatus('UFOLOAD accepted the video. Preparing player link…');
      onUploaded(uploaded.playerUrl);
      const reduction = file.size ? Math.max(0, Math.round((1 - compressed.size / file.size) * 100)) : 0;
      setProgress(100);
      setStatus(`Uploaded to UFOLOAD · ${(file.size / 1024 / 1024).toFixed(1)} MB → ${(compressed.size / 1024 / 1024).toFixed(1)} MB (${reduction}% smaller). Processing may continue in the background.`);
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : (() => { try { return JSON.stringify(error); } catch { return String(error); } })();
      console.error('[MOVEAN UFOLOAD upload diagnostic]', { stage, error });
      setStatus(`Upload diagnostic [${stage}]: ${message || 'Unknown error'}`);
    } finally {
      if (ffmpeg) {
        try { await ffmpeg.deleteFile(inputName); } catch { /* temporary file may not exist */ }
        try { await ffmpeg.deleteFile(outputName); } catch { /* temporary file may not exist */ }
      }
      setBusy(false);
    }
  };

  return <div className="movean-video-uploader">
    <div className="movean-video-uploader-head"><div><b>{kind === 'trailer' ? 'Upload trailer to UFOLOAD' : 'Upload full video to UFOLOAD'}</b><small>Compress locally to MP4 · H.264, then upload directly to UFOLOAD</small></div><span>720p / 480p</span></div>
    <div className="movean-video-uploader-controls">
      <select value={quality} disabled={busy} onChange={e=>setQuality(e.target.value as '720'|'480')} aria-label="Compression quality"><option value="720">720p · balanced</option><option value="480">480p · smaller file</option></select>
      <button type="button" disabled={busy} onClick={()=>inputRef.current?.click()}>{busy ? 'Processing…' : 'Choose video'}</button>
      <input ref={inputRef} type="file" accept="video/*" hidden onChange={e=>{void processUpload(e.target.files?.[0]);e.currentTarget.value='';}} />
    </div>
    {busy&&<div className="movean-video-progress"><span style={{width: progress + '%'}} /></div>}
    {status&&<small className="movean-video-status">{status}</small>}
    <small className="movean-video-note">The video is sent through the MOVEAN Worker; the UFOLOAD API key stays server-side. Only upload videos you have permission to host.</small>
  </div>;
}
