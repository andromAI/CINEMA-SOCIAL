import { useRef, useState } from 'react';
import { supabase } from './supabase';
import { initMoveanVideoUpload, uploadMoveanVideoDirect, completeMoveanVideoUpload } from './api';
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

  const processUpload = async (file?: File) => {
    if (!file || !supabase || busy) return;
    if (file.type && !file.type.startsWith('video/')) { setStatus('Please select a video file.'); return; }
    if (!mediaId || !title.trim()) { setStatus('Select a TMDB title before uploading.'); return; }
    setBusy(true);
    setProgress(0);
    setStatus('Preparing secure direct upload…');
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
      setStatus('Requesting a secure UFOLOAD upload URL…');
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

      uploadId = String(initialized.upload_id || '');
      const uploadUrl = String(initialized.url || '');
      const uploadAuthorization = String(initialized.authorization || '');
      const chunkSize = Number(initialized.chunk_size || 0);
      if (!uploadId || !uploadUrl || !uploadAuthorization || !Number.isSafeInteger(chunkSize) || chunkSize < 1) {
        const receivedFields = Object.keys(initialized || {}).filter(key => !/grant|authorization|token|key|url/i.test(key));
        throw new Error('UFOLOAD init response is missing required fields (upload_id, url, authorization or chunk_size). Received fields: ' + receivedFields.join(', '));
      }
      setStatus('Uploading original video directly to UFOLOAD in verified chunks…');
      await uploadMoveanVideoDirect(uploadUrl, uploadAuthorization, chunkSize, file, percent => {
        setProgress(percent);
        setStatus('Uploading original video directly to UFOLOAD · ' + percent + '%');
      });

      setProgress(99);
      setStatus('Upload transferred. Finalizing video in UFOLOAD…');
      const completed = await completeMoveanVideoUpload(uploadId, token);
      const playerUrl = completed.playerUrl || completed.file?.playerUrl ||
        (completed.file?.public_id ? 'https://iframe.andromedans.live/e/' + encodeURIComponent(completed.file.public_id) : null);
      if (!playerUrl) throw new Error('UFOLOAD completed the upload but did not return a public player ID.');
      onUploaded(playerUrl);
      setProgress(100);
      setStatus('Uploaded to UFOLOAD · ' + (file.size / 1048576).toFixed(1) + ' MB. Processing may continue in the background.');
    } catch (error) {
      const message = error instanceof Error ? error.message
        : typeof error === 'string' ? error
        : (() => { try { return JSON.stringify(error); } catch { return String(error); } })();
      console.error('[MOVEAN UFOLOAD direct upload diagnostic]', { uploadId, error });
      setStatus('Upload diagnostic [direct-upload]: ' + (message || 'Unknown error'));
    } finally {
      setBusy(false);
    }
  };

  return <div className="movean-video-uploader">
    <div className="movean-video-uploader-head">
      <div>
        <b>{kind === 'trailer' ? 'Upload trailer to UFOLOAD' : 'Upload full video to UFOLOAD'}</b>
        <small>Upload directly to UFOLOAD storage using a short-lived signed URL</small>
      </div>
      <span>Direct upload</span>
    </div>
    <div className="movean-video-uploader-controls">
      <button type="button" disabled={busy} onClick={() => inputRef.current?.click()}>
        {busy ? 'Uploading…' : 'Choose video'}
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
      Video bytes go directly to UFOLOAD storage, not through the MOVEAN Worker. The UFOLOAD API key stays server-side.
      UFOLOAD applies your account plan's file-size limit. Only upload videos you have permission to host.
    </small>
  </div>;
}
