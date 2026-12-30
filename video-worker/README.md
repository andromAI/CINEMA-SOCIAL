# MOVEAN Video Discovery Worker

A small discovery API for searchable, embeddable YouTube videos and Internet Archive movie records with license metadata. It does not download, proxy, re-host, or bypass access controls for video files.

## Live deployment

- Worker: `movean-video`
- Base URL: `https://movean-video.shabestaniarmia6.workers.dev`
- Health: `https://movean-video.shabestaniarmia6.workers.dev/health`

The Worker has been deployed to Cloudflare. YouTube search remains disabled until the `YOUTUBE_API_KEY` secret is configured. Internet Archive discovery does not require that key.

## Deploy / update

1. Install Wrangler in this folder or use `npx wrangler`.
2. Set the production MOVEAN origin in `wrangler.toml` as `ALLOWED_ORIGIN` (do not leave `*` for production).
3. Add a YouTube Data API key as a Worker secret:

   ```bash
   npx wrangler secret put YOUTUBE_API_KEY
   ```

4. Deploy:

   ```bash
   npx wrangler deploy
   ```

The API key is a server-side secret and must never be placed in the React/Vite client or committed to Git.

## API

- `GET /health`
- `GET /api/search?q=interstellar`
- `GET /api/search?q=interstellar&source=youtube`
- `GET /api/search?q=public%20domain%20film&source=archive`

The default source is `all`. Results include `watchUrl`, `embedUrl` (YouTube only), source metadata, and a rights-review status.

## Playback and rights

- YouTube playback uses the official privacy-enhanced YouTube embed host. The API only requests videos marked embeddable by YouTube.
- YouTube search does not prove that an uploader owns or has licensed the content. Prefer verified studio/distributor channels and review each result before featuring it.
- Internet Archive results are restricted to records exposing a `licenseurl` field. This metadata is not a legal guarantee; review the item-level license and rights statement. The Worker links to the Archive item page instead of extracting or proxying media files.
- No scraping of streaming services, DRM circumvention, hotlinking of unauthorized streams, or direct-file extraction is implemented.

## Response shape

```json
{
  "query": "interstellar",
  "count": 1,
  "results": [
    {
      "id": "yt_VIDEO_ID",
      "title": "Official Trailer",
      "source": "youtube",
      "watchUrl": "https://www.youtube.com/watch?v=VIDEO_ID",
      "embedUrl": "https://www.youtube-nocookie.com/embed/VIDEO_ID",
      "mediaType": "trailer",
      "rights": "platform_hosted_check_required"
    }
  ],
  "providers": { "youtube": "enabled", "archive": "enabled" },
  "warnings": []
}
```
