import { useRef, useState } from 'react';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import { supabase } from './supabase';

type Props = { onUploaded: (url: string) => void };

export default function VideoUploader({ onUploaded }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const ffmpegRef = useRef<FFmpeg | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [quality, setQuality] = useState<'720'|'480'>('720');

  const getEncoder = async () => {
    if (ffmpegRef.current?.loaded) return ffmpegRef.current;
    const ffmpeg = new FFmpeg();
    ffmpeg.on('progress', ({ progress: value }) => setProgress(Math.max(0, Math.min(100, Math.round(value * 100)))));
    const base = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd';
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
    setBusy(true); setProgress(0); setStatus('Preparing video compressor…');
    let ffmpeg: FFmpeg | null = null;
    const inputName = 'movean-input.' + ((file.name.split('.').pop() || 'mp4').replace(/[^a-z0-9]/gi, '') || 'mp4');
    const outputName = 'movean-output.mp4';
    try {
      ffmpeg = await getEncoder();
      setStatus('Compressing to MP4 · H.264…');
      await ffmpeg.writeFile(inputName, await fetchFile(file));
      const maxWidth = quality === '720' ? '1280' : '854';
      await ffmpeg.exec(['-i', inputName, '-vf', `scale='min(${maxWidth},iw)':-2`, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', quality === '720' ? '29' : '31', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', outputName]);
      const bytes = await ffmpeg.readFile(outputName);
      const compressed = new Blob([new Uint8Array(bytes as Uint8Array)], { type: 'video/mp4' });
      const safeName = file.name.replace(/[^a-z0-9._-]/gi, '-').replace(/\.[^.]+$/, '').slice(0, 70) || 'video';
      const path = `movies/${Date.now()}-${safeName}.mp4`;
      setStatus(`Uploading compressed file · ${(compressed.size / 1024 / 1024).toFixed(1)} MB…`);
      const { error } = await supabase.storage.from('movean-videos').upload(path, compressed, { contentType: 'video/mp4', upsert: false, cacheControl: '31536000' });
      if (error) throw error;
      const { data } = supabase.storage.from('movean-videos').getPublicUrl(path);
      onUploaded(data.publicUrl);
      const reduction = file.size ? Math.max(0, Math.round((1 - compressed.size / file.size) * 100)) : 0;
      setStatus(`Uploaded · ${(file.size / 1024 / 1024).toFixed(1)} MB → ${(compressed.size / 1024 / 1024).toFixed(1)} MB (${reduction}% smaller)`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Compression or upload failed.');
    } finally {
      if (ffmpeg) {
        try { await ffmpeg.deleteFile(inputName); } catch { /* temporary file may not exist */ }
        try { await ffmpeg.deleteFile(outputName); } catch { /* temporary file may not exist */ }
      }
      setBusy(false);
    }
  };

  return <div className="movean-video-uploader">
    <div className="movean-video-uploader-head"><div><b>Upload video file</b><small>Compress locally to MP4 · H.264 before uploading</small></div><span>720p / 480p</span></div>
    <div className="movean-video-uploader-controls">
      <select value={quality} disabled={busy} onChange={e=>setQuality(e.target.value as '720'|'480')} aria-label="Compression quality"><option value="720">720p · balanced</option><option value="480">480p · smaller file</option></select>
      <button type="button" disabled={busy} onClick={()=>inputRef.current?.click()}>{busy ? 'Processing…' : 'Choose video'}</button>
      <input ref={inputRef} type="file" accept="video/*" hidden onChange={e=>{void processUpload(e.target.files?.[0]);e.currentTarget.value='';}} />
    </div>
    {busy&&<div className="movean-video-progress"><span style={{width: progress + '%'}} /></div>}
    {status&&<small className="movean-video-status">{status}</small>}
    <small className="movean-video-note">Compression runs on this device. Keep this page open until the upload finishes. Supabase project upload limits still apply.</small>
  </div>;
}
