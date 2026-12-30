export interface Env {
  YOUTUBE_API_KEY?: string;
  ALLOWED_ORIGIN?: string;
}

type VideoResult = {
  id: string;
  title: string;
  description: string;
  thumbnail: string | null;
  channel: string | null;
  publishedAt: string | null;
  source: "youtube" | "archive";
  watchUrl: string;
  embedUrl: string | null;
  mediaType: "trailer" | "clip" | "full_movie" | "unknown";
  rights: "platform_hosted_check_required" | "license_metadata_present";
};

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };

function response(data: unknown, status: number, origin: string): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...JSON_HEADERS,
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "GET, OPTIONS",
      "access-control-allow-headers": "Content-Type",
      "cache-control": "public, max-age=60",
      "x-content-type-options": "nosniff",
    },
  });
}

function clean(value: unknown, max = 500): string {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) : "";
}

async function searchYouTube(query: string, env: Env): Promise<VideoResult[]> {
  if (!env.YOUTUBE_API_KEY) return [];
  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.search = new URLSearchParams({
    part: "snippet",
    q: query,
    type: "video",
    maxResults: "12",
    safeSearch: "strict",
    videoEmbeddable: "true",
    key: env.YOUTUBE_API_KEY,
  }).toString();

  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`YouTube API returned ${res.status}`);
  const data = await res.json() as {
    items?: Array<{ id?: { videoId?: string }; snippet?: { title?: string; description?: string; channelTitle?: string; publishedAt?: string; thumbnails?: { high?: { url?: string }; medium?: { url?: string }; default?: { url?: string } } } }>;
  };

  return (data.items || []).flatMap((item): VideoResult[] => {
    const id = clean(item.id?.videoId, 40);
    if (!id) return [];
    const title = clean(item.snippet?.title, 200);
    const text = `${title} ${clean(item.snippet?.description, 500)}`.toLowerCase();
    const mediaType = /trailer|teaser|تریلر/.test(text) ? "trailer" : /clip|scene|کلیپ/.test(text) ? "clip" : "unknown";
    return [{
      id: `yt_${id}`,
      title,
      description: clean(item.snippet?.description, 500),
      thumbnail: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url || null,
      channel: clean(item.snippet?.channelTitle, 120) || null,
      publishedAt: clean(item.snippet?.publishedAt, 40) || null,
      source: "youtube",
      watchUrl: `https://www.youtube.com/watch?v=${id}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
      mediaType,
      rights: "platform_hosted_check_required",
    }];
  });
}

async function searchArchive(query: string): Promise<VideoResult[]> {
  const url = new URL("https://archive.org/advancedsearch.php");
  url.search = new URLSearchParams({
    q: `(${query.replace(/[+\-!(){}\[\]^"~*?:\\/]/g, " ")} ) AND mediatype:movies AND licenseurl:*`,
    fl: "identifier,title,description,creator,year,licenseurl",
    rows: "12",
    page: "1",
    output: "json",
  }).toString();
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`Internet Archive returned ${res.status}`);
  const data = await res.json() as { response?: { docs?: Array<Record<string, unknown>> } };
  return (data.response?.docs || []).flatMap((doc): VideoResult[] => {
    const identifier = clean(doc.identifier, 120);
    const license = clean(doc.licenseurl, 500);
    if (!identifier || !license) return [];
    return [{
      id: `ia_${identifier}`,
      title: clean(doc.title, 200) || identifier,
      description: clean(doc.description, 500),
      thumbnail: `https://archive.org/services/img/${encodeURIComponent(identifier)}`,
      channel: clean(doc.creator, 120) || "Internet Archive",
      publishedAt: clean(doc.year, 20) || null,
      source: "archive",
      watchUrl: `https://archive.org/details/${encodeURIComponent(identifier)}`,
      embedUrl: null,
      mediaType: "full_movie",
      rights: "license_metadata_present",
    }];
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = env.ALLOWED_ORIGIN || "*";
    if (request.method === "OPTIONS") return new Response(null, {
      headers: {
        "access-control-allow-origin": origin,
        "access-control-allow-methods": "GET, OPTIONS",
        "access-control-allow-headers": "Content-Type",
        "access-control-max-age": "86400",
      },
    });
    if (request.method !== "GET") return response({ error: "Method not allowed" }, 405, origin);

    const url = new URL(request.url);
    if (url.pathname === "/health") return response({ ok: true, service: "MOVEAN Video Discovery", version: "1.0.0" }, 200, origin);
    if (url.pathname !== "/" && url.pathname !== "/api/search") return response({ error: "Not found" }, 404, origin);

    const query = clean(url.searchParams.get("q"), 120);
    if (query.length < 2) return response({ error: "Query must contain at least 2 characters." }, 400, origin);
    const source = url.searchParams.get("source") || "all";
    if (!["all", "youtube", "archive"].includes(source)) return response({ error: "Invalid source." }, 400, origin);

    try {
      const tasks: Promise<VideoResult[]>[] = [];
      if (source === "all" || source === "youtube") tasks.push(searchYouTube(query, env));
      if (source === "all" || source === "archive") tasks.push(searchArchive(query));
      const settled = await Promise.allSettled(tasks);
      const results = settled.flatMap(item => item.status === "fulfilled" ? item.value : []);
      const errors = settled.flatMap(item => item.status === "rejected" ? [clean(item.reason instanceof Error ? item.reason.message : "Provider error", 180)] : []);
      const unique = [...new Map(results.map(item => [item.id, item])).values()];
      return response({
        query,
        count: unique.length,
        results: unique,
        providers: {
          youtube: source !== "archive" ? (env.YOUTUBE_API_KEY ? "enabled" : "missing_api_key") : "not_requested",
          archive: source !== "youtube" ? "enabled" : "not_requested",
        },
        warnings: [
          "YouTube search results are not automatically verified as official or licensed by MOVEAN. Use platform playback and confirm rights before featuring content.",
          "Internet Archive license metadata is a discovery signal, not a legal guarantee. Review each item's license and rights statement before enabling playback.",
          ...errors,
        ],
      }, 200, origin);
    } catch {
      return response({ error: "Search providers are temporarily unavailable." }, 502, origin);
    }
  },
};
