export interface Env {
  TMDB_READ_ACCESS_TOKEN: string;
}

type TmdbVideo = {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
  official: boolean;
  published_at?: string;
  iso_639_1?: string;
};

const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "Content-Type",
  "cache-control": "public, max-age=300",
};

function json(data: unknown, status = 200, extra: HeadersInit = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...jsonHeaders, ...extra },
  });
}

function rankVideo(video: TmdbVideo): number {
  return (video.official ? 100 : 0)
    + (video.type === "Trailer" ? 30 : video.type === "Teaser" ? 10 : 0)
    + (video.iso_639_1 === "en" ? 8 : video.iso_639_1 === "xx" ? 4 : 0)
    + (/official/i.test(video.name) ? 2 : 0);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: jsonHeaders });
    }
    if (request.method !== "GET") {
      return json({ error: "METHOD_NOT_ALLOWED" }, 405);
    }
    // Keep trailer API handling in this Worker; serve the React/Vite app for all other paths.
    if (url.pathname !== "/api/trailer" && url.pathname !== "/trailer") {
      return env.ASSETS.fetch(request);
    }

    const type = url.searchParams.get("type");
    const idText = url.searchParams.get("id") || "";
    const id = Number(idText);
    if ((type !== "movie" && type !== "tv") || !/^[0-9]+$/.test(idText) || !Number.isSafeInteger(id) || id <= 0) {
      return json({ error: "INVALID_MEDIA_ID", message: "Use type=movie|tv and a positive TMDB id." }, 400);
    }
    if (!env.TMDB_READ_ACCESS_TOKEN) {
      return json({ error: "TMDB_TOKEN_NOT_CONFIGURED" }, 503);
    }

    const cache = caches.default;
    const cacheKey = new Request(url.toString(), request);
    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    try {
      const tmdbUrl = `https://api.themoviedb.org/3/${type}/${id}/videos?language=en-US`;
      const response = await fetch(tmdbUrl, {
        headers: {
          Authorization: `Bearer ${env.TMDB_READ_ACCESS_TOKEN}`,
          Accept: "application/json",
        },
      });
      if (!response.ok) {
        return json({ error: "TMDB_REQUEST_FAILED", status: response.status }, 502);
      }

      const payload = await response.json() as { results?: TmdbVideo[] };
      let videos = (payload.results || []).filter(video =>
        video.site === "YouTube" && Boolean(video.key) && ["Trailer", "Teaser"].includes(video.type)
      );

      // If the English endpoint has no usable trailer, ask TMDB for its unfiltered list.
      if (!videos.length) {
        const fallbackResponse = await fetch(`https://api.themoviedb.org/3/${type}/${id}/videos`, {
          headers: {
            Authorization: `Bearer ${env.TMDB_READ_ACCESS_TOKEN}`,
            Accept: "application/json",
          },
        });
        if (fallbackResponse.ok) {
          const fallbackPayload = await fallbackResponse.json() as { results?: TmdbVideo[] };
          videos = (fallbackPayload.results || []).filter(video =>
            video.site === "YouTube" && Boolean(video.key) && ["Trailer", "Teaser"].includes(video.type)
          );
        }
      }

      videos.sort((a, b) => rankVideo(b) - rankVideo(a)
        || (b.published_at || "").localeCompare(a.published_at || ""));

      const selected = videos[0];
      const result = selected ? {
        found: true,
        source: "TMDB",
        id,
        mediaType: type,
        video: selected,
        embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(selected.key)}?rel=0`,
        watchUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(selected.key)}`,
        thumbnailUrl: `https://i.ytimg.com/vi/${encodeURIComponent(selected.key)}/hqdefault.jpg`,
      } : {
        found: false,
        source: "TMDB",
        id,
        mediaType: type,
        video: null,
        message: "TMDB has no YouTube trailer or teaser for this title.",
      };

      const output = json(result, 200, { "cache-control": "public, max-age=300" });
      await cache.put(cacheKey, output.clone());
      return output;
    } catch {
      return json({ error: "TRAILER_LOOKUP_FAILED" }, 502);
    }
  },
} satisfies ExportedHandler<Env>;
