import { useRef, useState } from 'react';
import { supabase } from './supabase';
import { initMoveanVideoUpload, uploadMoveanVideoPart, completeMoveanVideoUpload } from './api';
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
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [uploadingLabel, setUploadingLabel] = useState('');

  const processUpload = async (file?: File) => {
    if (!file || !supabase || busy) return;
    if (!file.type.startsWith('video/')) { setStatus('Please select a video file.'); return; }
    if (!mediaId || !title.trim()) { setStatus('Select a TMDB title before uploading.'); return; }
    setBusy(true);
    setProgress(0);
    setStatus('Preparing multipart upload…');
    let uploadId = '';
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session?.access_token) throw new Error('Please sign in again before uploading.');
      const token = sessionData.session.access_token;
      const extension = (file.name.split('.').pop() || '').toLowerCase();
      if (!['mp4', 'm4v', 'webm', 'mkv', 'mov', 'ogv'].includes(extension)) {
        throw new Error('Unsupported video format. Use MP4, M4V, WebM, MKV, MOV or OGV.');
      }
      const filename = file.name.replace(/[^a-z0-9._-]/gi, '-').slice(0, 90) || ('video.' + extension);
      setStatus('Starting secure multipart upload…');
      const initialized = await initMoveanVideoUpload({
        filename,
        title,
        type: mediaType,
        id: mediaId,
        size: file.size,
        mimeType: file.type || 'application/octet-stream',
        rightsConfirmed: true,
        kind,
      }, token);

      uploadId = String(initialized.upload_id || initialized.uploadId || initialized.id || initialized.upload?.id || '');
      const partSize = Number(initialized.part_size || initialized.partSize || initialized.upload?.part_size);
      if (!uploadId || !Number.isSafeInteger(partSize) || partSize < 262144) {
        throw new Error('UFOLOAD returned an invalid multipart upload session or part size.');
      }

      const totalParts = Math.ceil(file.size / partSize);
      if (!Number.isSafeInteger(totalParts) || totalParts < 1) throw new Error('Invalid multipart upload size.');
      setStatus('Uploading original video in ' + totalParts + ' parts · ' + (file.size / 1048576).toFixed(1) + ' MB…');

      for (let part = 1; part <= totalParts; part++) {
        const from = (part - 1) * partSize;
        const to = Math.min(file.size, from + partSize);
        const chunk = file.slice(from, to, 'application/octet-stream');
        setUploadingLabel('Part ' + part + '/' + totalParts);
        await uploadMoveanVideoPart(uploadId, part, chunk, token);
        setProgress(Math.round((part / totalParts) * 92));
      }

      setStatus('All parts uploaded. Finalizing video on UFOLOAD…');
      const completed = await completeMoveanVideoUpload(uploadId, totalParts, token);
      const playerUrl = completed.playerUrl || completed.file?.playerUrl ||
        (completed.file?.public_id ? 'https://iframe.andromedans.live/e/' + encodeURIComponent(completed.file.public_id) : null);
      if (!playerUrl) throw new Error('UFOLOAD completed the upload but did not return a public player ID.');
      onUploaded(playerUrl);
      setProgress(100);
      setStatus('Uploaded to UFOLOAD · ' + (file.size / 1048576).toFixed(1) + ' MB · ' + totalParts + ' parts. Processing may continue in the background.');
    } catch (error) {
      const message = error instanceof Error ? error.message
        : typeof error === 'string' ? error
        : (() => { try { return JSON.stringify(error); } catch { return String(error); } })();
      console.error('[MOVEAN UFOLOAD multipart upload diagnostic]', { uploadId, error });
      setStatus('Upload diagnostic [multipart-upload]: ' + (message || 'Unknown error'));
    } finally {
      setBusy(false);
      setUploadingLabel('');
    }
  };

  return <div className="movean-video-uploader">
    <div className="movean-video-uploader-head">
      <div>
        <b>{kind === 'trailer' ? 'Upload trailer to UFOLOAD' : 'Upload full video to UFOLOAD'}</b>
        <small>Upload the original video in resumable parts through MOVEAN Worker</small>
      </div>
      <span>Multipart upload</span>
    </div>
    <div className="movean-video-uploader-controls">
      <button type="button" disabled={busy} onClick={() => inputRef.current?.click()}>
        {busy ? (uploadingLabel || 'Uploading…') : 'Choose video'}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="video/mp4,video/x-m4v,video/webm,video/x-matroska,video/quicktime,video/ogg,.mp4,.m4v,.webm,.mkv,.mov,.ogv"
        hidden
        onChange={e => { void processUpload(e.target.files?.[0]); e.currentTarget.value = ''; }}
      />
    </div>
    {busy && <div className="movean-video-progress"><span style={{ width: progress + '%' }} /></div>}
    {status && <small className="movean-video-status">{status}</small>}
    <small className="movean-video-note">
      Original video is transferred in resumable parts through MOVEAN Worker. The UFOLOAD API key stays server-side.
      UFOLOAD applies your account plan's file-size limit. Only upload videos you have permission to host.
    </small>
  </div>;
}
