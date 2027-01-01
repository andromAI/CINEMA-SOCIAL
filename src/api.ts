import type { MediaItem, MediaType } from './types';

const TMDB_PROXY = 'https://ovean-trailer.shabestaniarmia6.workers.dev/api/tmdb';

export const imageUrl = (path: string | null | undefined, size = 'w500') =>
  path ? 'https://image.tmdb.org/t/p/' + encodeURIComponent(size) + path : '';

export function explainTmdbError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error || 'Unknown error');
  if (raw.includes('TMDB_PROXY_NOT_CONFIGURED')) return 'The Cloudflare TMDB proxy is deployed but its TMDB_API_KEY secret is missing.';
  if (raw.includes('TMDB_401')) return 'TMDB rejected the access token (HTTP 401). The token may be invalid, expired or copied incorrectly.';
  if (raw.includes('TMDB_403')) return 'TMDB denied access (HTTP 403). Check API permissions and whether the request is blocked.';
  if (raw.includes('TMDB_404')) return 'TMDB could not find this title (HTTP 404). Check the title ID and media type.';
  if (raw.includes('TMDB_429')) return 'TMDB rate limit reached (HTTP 429). Wait a little and retry.';
  if (/TMDB_5\d\d/.test(raw)) return 'TMDB is temporarily unavailable (server error). Try again later.';
  if (raw.includes('TMDB_NETWORK_ERROR') || /failed to fetch|networkerror|load failed|timeout|network request failed/i.test(raw)) return 'The browser could not reach TMDB. This may be a network, DNS, regional filtering or connectivity issue; test another network to confirm.';
  return raw.startsWith('TMDB_') ? raw : 'Could not contact TMDB: ' + raw;
}

async function tmdb<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${TMDB_PROXY}?path=${encodeURIComponent(path)}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(20000),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error('TMDB_NETWORK_ERROR: ' + message);
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`TMDB_${response.status}: ${detail.slice(0,500)}`);
  }
  return response.json() as Promise<T>;
}

export async function getTrending(type: 'all' | MediaType = 'all') {
  const data = await tmdb<{ results: MediaItem[] }>(`/trending/${type}/week?language=en-US`);
  return data.results;
}

export async function getNowPlaying() {
  const data = await tmdb<{ results: MediaItem[] }>('/movie/now_playing?language=en-US&page=1');
  return data.results;
}

export async function searchPeople(query: string): Promise<PersonProfile[]> { const data=await tmdb<{results:PersonProfile[]}>(`/search/person?query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`); return data.results; }
export async function searchCompanies(query: string): Promise<CompanyProfile[]> { const data=await tmdb<{results:CompanyProfile[]}>(`/search/company?query=${encodeURIComponent(query)}&page=1`); return data.results; }

export async function searchMedia(query: string) {
  const data = await tmdb<{ results: MediaItem[] }>(`/search/multi?query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`);
  return data.results.filter(item => item.media_type === 'movie' || item.media_type === 'tv');
}

export type Genre = { id: number; name: string };
export type CatalogFilters = { type: 'all' | MediaType; genre: string; company: string; actor: string; sort: string; page: number };
export type CatalogResult = { results: MediaItem[]; page: number; total_pages: number; total_results: number };

export async function getGenres(type: MediaType = 'movie') {
  const data = await tmdb<{ genres: Genre[] }>(`/genre/${type}/list?language=en-US`);
  return data.genres;
}

export async function discoverCatalog(filters: CatalogFilters): Promise<CatalogResult> {
  const params = new URLSearchParams({
    language: 'en-US',
    page: String(filters.page),
    sort_by: filters.sort,
    include_adult: 'false',
    include_video: 'false',
  });
  if (filters.type === 'tv') {
    const tvSort = filters.sort === 'primary_release_date.desc' ? 'first_air_date.desc' : filters.sort === 'original_title.asc' ? 'name.asc' : filters.sort === 'revenue.desc' ? 'vote_count.desc' : filters.sort;
    params.set('sort_by', tvSort);
  }
  if (filters.genre) params.set('with_genres', filters.genre);
  if (filters.company.trim()) {
    const found = await tmdb<{ results: { id: number; name: string }[] }>(`/search/company?query=${encodeURIComponent(filters.company.trim())}&page=1`);
    if (found.results[0]) params.set('with_companies', String(found.results[0].id));
    else return { results: [], page: filters.page, total_pages: 0, total_results: 0 };
  }
  if (filters.actor.trim()) {
    const found = await tmdb<{ results: { id: number; name: string; known_for_department?: string }[] }>(`/search/person?query=${encodeURIComponent(filters.actor.trim())}&include_adult=false&language=en-US&page=1`);
    const person = found.results.find(p => p.known_for_department === 'Acting') || found.results[0];
    if (person) params.set('with_cast', String(person.id));
    else return { results: [], page: filters.page, total_pages: 0, total_results: 0 };
  }
  if (filters.type === 'all') {
    const tvParams = new URLSearchParams(params);
    tvParams.set('sort_by', filters.sort === 'primary_release_date.desc' ? 'first_air_date.desc' : filters.sort === 'original_title.asc' ? 'name.asc' : filters.sort === 'revenue.desc' ? 'vote_count.desc' : filters.sort);
    const [movies, shows] = await Promise.all([
      tmdb<CatalogResult>(`/discover/movie?${params.toString()}`),
      tmdb<CatalogResult>(`/discover/tv?${tvParams.toString()}`),
    ]);
    const results = [...movies.results.map(item => ({ ...item, media_type: 'movie' as const })), ...shows.results.map(item => ({ ...item, media_type: 'tv' as const }))];
    return { results, page: filters.page, total_pages: Math.max(movies.total_pages, shows.total_pages), total_results: movies.total_results + shows.total_results };
  }
  const mediaType: MediaType = filters.type === 'tv' ? 'tv' : 'movie';
  const data = await tmdb<CatalogResult>(`/discover/${mediaType}?${params.toString()}`);
  return { ...data, results: data.results.map(item => ({ ...item, media_type: mediaType })) };
}

export type YoutubeTrailer = { key: string; name: string; official: boolean; type: string };

export async function getYoutubeTrailer(id: number, type: MediaType): Promise<YoutubeTrailer | null> {
  const data = await tmdb<{ results?: Array<{ key?: string; name?: string; site?: string; type?: string; official?: boolean }> }>(`/${type}/${id}/videos?language=en-US`);
  const videos = (data.results || []).filter(video =>
    video.site === 'YouTube' && Boolean(video.key) && /trailer|teaser/i.test(video.type || '')
  );
  videos.sort((a, b) =>
    Number(Boolean(b.official)) - Number(Boolean(a.official)) ||
    Number(/trailer/i.test(b.type || '')) - Number(/trailer/i.test(a.type || ''))
  );
  const selected = videos[0];
  return selected?.key ? {
    key: selected.key,
    name: selected.name || 'Official trailer',
    official: Boolean(selected.official),
    type: selected.type || 'Trailer',
  } : null;
}

export async function getDetails(id: number, type: MediaType) {
  return tmdb<MediaItem & { genres?: { id: number; name: string }[]; runtime?: number; number_of_seasons?: number; number_of_episodes?: number; status?: string; tagline?: string; homepage?: string; external_ids?: { imdb_id?: string | null }; production_companies?: { id: number; name: string; logo_path: string | null; origin_country: string }[]; credits?: { cast?: { id: number; name: string; character?: string; profile_path: string | null }[]; crew?: { id: number; name: string; job?: string; department?: string; profile_path: string | null }[] } }>(`/${type}/${id}?append_to_response=credits,external_ids&language=en-US`);
}


export type PersonCredit = { id: number; media_type: MediaType; title?: string; name?: string; character?: string; job?: string; department?: string; poster_path: string | null; release_date?: string; first_air_date?: string; vote_average?: number };
export async function getPersonCredits(personId: number): Promise<PersonCredit[]> {
  const data = await tmdb<{ cast?: PersonCredit[]; crew?: PersonCredit[] }>(`/person/${personId}/combined_credits?language=en-US`);
  const unique = new Map<string, PersonCredit>();
  [...(data.cast || []), ...(data.crew || [])].forEach(credit => unique.set(`${credit.media_type}-${credit.id}`, credit));
  return [...unique.values()].sort((x, y) => (y.release_date || y.first_air_date || '').localeCompare(x.release_date || x.first_air_date || ''));
}
export async function getCompanyCredits(companyId: number, page = 1): Promise<CatalogResult> {
  const [movies, shows] = await Promise.all([
    tmdb<CatalogResult>(`/discover/movie?with_companies=${companyId}&sort_by=popularity.desc&include_adult=false&language=en-US&page=${page}`),
    tmdb<CatalogResult>(`/discover/tv?with_companies=${companyId}&sort_by=popularity.desc&include_adult=false&language=en-US&page=${page}`),
  ]);
  const results = [...movies.results.map(x => ({ ...x, media_type: 'movie' as const })), ...shows.results.map(x => ({ ...x, media_type: 'tv' as const }))].sort((x,y)=>(y.vote_average||0)-(x.vote_average||0));
  return { results, page, total_pages: Math.max(movies.total_pages, shows.total_pages), total_results: movies.total_results + shows.total_results };
}


export type PersonProfile = {
  id: number; name: string; biography?: string; birthday?: string | null; deathday?: string | null;
  place_of_birth?: string | null; known_for_department?: string; homepage?: string | null;
  profile_path?: string | null; popularity?: number; imdb_id?: string | null;
};
export type CompanyProfile = {
  id: number; name: string; description?: string; headquarters?: string; homepage?: string;
  origin_country?: string; logo_path?: string | null; parent_company?: { id: number; name: string } | null;
};
export async function getPersonProfile(id: number): Promise<PersonProfile> {
  return tmdb<PersonProfile>(`/person/${id}?language=en-US`);
}
export async function getCompanyProfile(id: number): Promise<CompanyProfile> {
  return tmdb<CompanyProfile>(`/company/${id}`);
}
export async function getFeaturedPeople() {
  const data = await tmdb<{ results: PersonProfile[] }>(`/person/popular?language=en-US&page=1`);
  return data.results.slice(0, 10);
}
export async function getFeaturedCompanies() {
  const names = ['Warner Bros.', 'Universal Pictures', 'Walt Disney Pictures', 'Sony Pictures', 'Paramount Pictures', '20th Century Studios', 'A24', 'Legendary Pictures'];
  const found = await Promise.all(names.map(async name => {
    try {
      const data = await tmdb<{ results: CompanyProfile[] }>(`/search/company?query=${encodeURIComponent(name)}&page=1`);
      return data.results[0];
    } catch { return undefined; }
  }));
  return found.filter((company): company is CompanyProfile => Boolean(company));
}
export type ExternalRating = { source: string; value: string };
export async function getExternalRatings(imdbId?: string) {
  const key = import.meta.env.VITE_OMDB_API_KEY as string | undefined;
  if (!key || !imdbId) return [] as ExternalRating[];
  const response = await fetch(`https://www.omdbapi.com/?i=${encodeURIComponent(imdbId)}&apikey=${encodeURIComponent(key)}&tomatoes=true`);
  if (!response.ok) return [] as ExternalRating[];
  const data = await response.json() as { Response?: string; Ratings?: { Source: string; Value: string }[]; Metascore?: string; imdbRating?: string; tomatoUserMeter?: string; tomatoUserRating?: string; tomatoMeter?: string; tomatoRating?: string };
  if (data.Response !== 'True') return [] as ExternalRating[];
  const ratings = [...(data.Ratings || [])];
  if (data.imdbRating && data.imdbRating !== 'N/A' && !ratings.some(r => /internet movie database|imdb/i.test(r.Source))) ratings.push({ Source: 'IMDb', Value: data.imdbRating + '/10' });
  if (data.Metascore && data.Metascore !== 'N/A' && !ratings.some(r => /metacritic/i.test(r.Source))) ratings.push({ Source: 'Metacritic', Value: data.Metascore + '/100' });
  if (data.tomatoUserMeter && data.tomatoUserMeter !== 'N/A') ratings.push({ Source: 'Rotten Tomatoes Popcornmeter', Value: data.tomatoUserMeter + '%' });
  else if (data.tomatoUserRating && data.tomatoUserRating !== 'N/A') ratings.push({ Source: 'Rotten Tomatoes Popcornmeter', Value: data.tomatoUserRating + '/5' });
  else if (data.tomatoMeter && data.tomatoMeter !== 'N/A' && !ratings.some(r => /rotten tomatoes/i.test(r.Source))) ratings.push({ Source: 'Rotten Tomatoes Tomatometer', Value: data.tomatoMeter + '%' });
  return ratings.map(r => ({ source: r.Source, value: r.Value })).filter(r => r.value && r.value !== 'N/A');
}

export type Provider = { provider_id: number; provider_name: string; logo_path: string; display_priority: number };
export async function getProviders() {
  const data = await tmdb<{ results: Provider[] }>('/watch/providers/movie?language=en-US&watch_region=US');
  return data.results.sort((a, b) => a.display_priority - b.display_priority).slice(0, 18);
}
export async function getPicks(type: MediaType, query: string): Promise<MediaItem[]> {
  const data = await tmdb<{ results: MediaItem[] }>(`/discover/${type}?language=en-US&include_adult=false&sort_by=popularity.desc&vote_count.gte=100&${query}`);
  return data.results.map(item => ({ ...item, media_type: type }));
}


export type MoveanMediaSource = {
  id: string;
  name: string;
  status: string;
  durationMs?: number | null;
  size?: number | null;
  maxQuality?: string | null;
  playerUrl: string;
  playbackUrl?: string | null;
};

export type MoveanMediaSearchResult = {
  found: boolean;
  provider: 'UFOLOAD';
  sources: MoveanMediaSource[];
};

const MEDIA_WORKER_URL = ((import.meta.env.VITE_MEDIA_WORKER_URL as string | undefined)?.trim() || 'https://ovean-trailer.shabestaniarmia6.workers.dev').replace(/\/$/, '');

async function mediaWorker<T>(path: string, token?: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(new URL(path, MEDIA_WORKER_URL).toString(), {
      ...init,
      signal: init.signal || AbortSignal.timeout(16000),
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.headers || {}),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error || 'Unknown network error');
    if (/abort|timeout/i.test(message)) {
      throw new Error('MEDIA_WORKER_TIMEOUT: The media library took too long to respond. The upload has not been declared missing; retry the lookup.');
    }
    throw new Error('MEDIA_WORKER_NETWORK_ERROR: ' + message);
  }
  const data = await response.json().catch(() => ({})) as any;
  if (!response.ok) {
    const details = data.details;
    const detailMessage = typeof details === 'string'
      ? details
      : details?.error || details?.message || details?.details?.reason || '';
    const parts = [
      data.error || `MEDIA_WORKER_${response.status}`,
      data.upstreamStatus ? `UFOLOAD HTTP ${data.upstreamStatus}` : '',
      detailMessage,
    ].filter(Boolean);
    throw new Error(parts.join(' · '));
  }
  return data as T;
}

export async function getMoveanMediaSources(id: number, type: MediaType): Promise<MoveanMediaSource[]> {
  const params = new URLSearchParams({ id: String(id), type });
  const data = await mediaWorker<MoveanMediaSearchResult>(`/api/media/public/search?${params.toString()}`);
  return data.sources || [];
}

export async function searchMoveanLibrary(id: number, type: MediaType, token: string): Promise<MoveanMediaSource[]> {
  const params = new URLSearchParams({ id: String(id), type });
  const data = await mediaWorker<MoveanMediaSearchResult>(`/api/media/search?${params.toString()}`, token);
  return data.sources || [];
}

export async function importMoveanMedia(payload: {
  url: string; title: string; type: MediaType; id: number; rightsConfirmed: true;
}, token: string) {
  return mediaWorker<{ accepted: boolean; provider: string; name: string; import: any }>('/api/media/import', token, {
    method: 'POST', body: JSON.stringify(payload),
  });
}

export async function initMoveanVideoUpload(payload: {
  filename: string; title: string; type: MediaType; id: number; size: number; mimeType: string;
  rightsConfirmed: true; kind?: 'movie' | 'trailer';
}, token: string) {
  return mediaWorker<any>('/api/media/upload/init', token, {
    method: 'POST',
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30000),
  });
}

const UFOLOAD_UPLOAD_CHUNK_BYTES = 8 * 1024 * 1024;

function ufoNodeRequest(url: string, authorization: string, method: 'GET' | 'PUT', body?: Blob, onProgress?: (loaded: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.timeout = 10 * 60 * 1000;
    xhr.setRequestHeader('Authorization', authorization);
    if (method === 'PUT') xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    if (onProgress && method === 'PUT') {
      xhr.upload.onprogress = event => {
        if (event.lengthComputable) onProgress(event.loaded);
      };
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(xhr.responseText || '');
      else reject(new Error('UFOLOAD storage ' + method + ' failed with HTTP ' + xhr.status + ': ' + (xhr.responseText || '').slice(0, 500)));
    };
    xhr.onerror = () => reject(new Error('UFOLOAD_STORAGE_NETWORK_ERROR: the browser could not reach the upload node.'));
    xhr.ontimeout = () => reject(new Error('UFOLOAD_STORAGE_TIMEOUT: a chunk request exceeded 10 minutes.'));
    xhr.onabort = () => reject(new Error('UFOLOAD_STORAGE_UPLOAD_ABORTED.'));
    if (method === 'PUT' && body) xhr.send(body);
    else xhr.send();
  });
}

export async function uploadMoveanVideoDirect(uploadUrl: string, authorization: string, serverChunkSize: number, file: File, onProgress: (percent: number) => void): Promise<void> {
  let target: URL;
  try { target = new URL(uploadUrl); } catch { throw new Error('UFOLOAD returned an invalid upload-node URL.'); }
  if (target.protocol !== 'https:') throw new Error('UFOLOAD upload-node URL must use HTTPS.');
  if (!authorization || !Number.isSafeInteger(serverChunkSize) || serverChunkSize < 1) {
    throw new Error('UFOLOAD init response is missing its upload grant or chunk size.');
  }

  const chunkSize = Math.min(UFOLOAD_UPLOAD_CHUNK_BYTES, serverChunkSize);
  let offset = 0;
  while (offset < file.size) {
    const end = Math.min(offset + chunkSize, file.size);
    const chunkUrl = new URL(target.toString());
    chunkUrl.searchParams.set('offset', String(offset));
    let chunkLoaded = 0;
    await ufoNodeRequest(chunkUrl.toString(), authorization, 'PUT', file.slice(offset, end), loaded => {
      chunkLoaded = loaded;
      const percent = Math.floor(((offset + Math.min(loaded, end - offset)) / file.size) * 99);
      onProgress(Math.max(0, Math.min(99, percent)));
    });
    offset = end;

    // Confirm the node's accepted offset after every chunk. This also refreshes
    // the upload reservation so long transfers do not expire while idle.
    const stateText = await ufoNodeRequest(target.toString(), authorization, 'GET');
    let state: { offset?: number };
    try { state = JSON.parse(stateText) as { offset?: number }; }
    catch { throw new Error('UFOLOAD upload node returned an unreadable offset response.'); }
    if (Number(state.offset) !== offset) {
      throw new Error('UFOLOAD upload offset mismatch: expected ' + offset + ', node reports ' + String(state.offset) + '.');
    }
    onProgress(Math.max(0, Math.min(99, Math.floor((offset / file.size) * 99))));
  }
}

export async function completeMoveanVideoUpload(uploadId: string, token: string) {
  return mediaWorker<any>('/api/media/upload/complete', token, {
    method: 'POST',
    body: JSON.stringify({ uploadId }),
    signal: AbortSignal.timeout(3 * 60 * 1000),
  });
}

export async function getMoveanMediaFile(fileId: string, token: string) {
  return mediaWorker<{ file: any; status: string; playerUrl: string | null; playbackUrl: string | null; posterUrl: string | null }>(`/api/media/file?id=${encodeURIComponent(fileId)}`, token);
}


export async function getSimilarTitles(item: MediaItem): Promise<MediaItem[]> {
  const type: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
  const data = await tmdb<{ results: MediaItem[] }>(`/${type}/${item.id}/recommendations?language=en-US&page=1`);
  return data.results.slice(0, 12).map(title => ({ ...title, media_type: type }));
}


export type CinemaCalendarFilters = {
  year: number;
  month: number;
  type: 'all' | MediaType;
  region: string;
  page: number;
};
export type CinemaCalendarResult = {
  results: MediaItem[];
  page: number;
  total_pages: number;
  total_results: number;
};

export async function getCinemaCalendar(filters: CinemaCalendarFilters): Promise<CinemaCalendarResult> {
  const start = new Date(Date.UTC(filters.year, filters.month, 1)).toISOString().slice(0, 10);
  const end = new Date(Date.UTC(filters.year, filters.month + 1, 0)).toISOString().slice(0, 10);
  const common = new URLSearchParams({
    language: 'en-US',
    include_adult: 'false',
    include_video: 'false',
    page: String(filters.page),
  });
  const movieParams = new URLSearchParams(common);
  movieParams.set('release_date.gte', start);
  movieParams.set('release_date.lte', end);
  movieParams.set('sort_by', 'release_date.asc');
  if (filters.region && filters.region !== 'ALL') movieParams.set('region', filters.region);

  const tvParams = new URLSearchParams(common);
  tvParams.set('first_air_date.gte', start);
  tvParams.set('first_air_date.lte', end);
  tvParams.set('sort_by', 'first_air_date.asc');

  if (filters.type === 'movie') {
    const data = await tmdb<CatalogResult>(`/discover/movie?${movieParams.toString()}`);
    return { ...data, results: data.results.map(item => ({ ...item, media_type: 'movie' as const })) };
  }
  if (filters.type === 'tv') {
    const data = await tmdb<CatalogResult>(`/discover/tv?${tvParams.toString()}`);
    return { ...data, results: data.results.map(item => ({ ...item, media_type: 'tv' as const })) };
  }
  const [movies, shows] = await Promise.all([
    tmdb<CatalogResult>(`/discover/movie?${movieParams.toString()}`),
    tmdb<CatalogResult>(`/discover/tv?${tvParams.toString()}`),
  ]);
  const results = [
    ...movies.results.map(item => ({ ...item, media_type: 'movie' as const })),
    ...shows.results.map(item => ({ ...item, media_type: 'tv' as const })),
  ].sort((a, b) => {
    const dateA = a.release_date || a.first_air_date || '';
    const dateB = b.release_date || b.first_air_date || '';
    return dateA.localeCompare(dateB) || (a.title || a.name || '').localeCompare(b.title || b.name || '');
  });
  return {
    results,
    page: filters.page,
    total_pages: Math.max(movies.total_pages, shows.total_pages),
    total_results: movies.total_results + shows.total_results,
  };
}

export async function getCinemaCalendarDate(filters: Omit<CinemaCalendarFilters, 'year' | 'month' | 'page'> & { date: string }): Promise<MediaItem[]> {
  const common = new URLSearchParams({
    language: 'en-US',
    include_adult: 'false',
    include_video: 'false',
    page: '1',
  });
  const movieParams = new URLSearchParams(common);
  movieParams.set('release_date.gte', filters.date);
  movieParams.set('release_date.lte', filters.date);
  movieParams.set('sort_by', 'release_date.asc');
  if (filters.region && filters.region !== 'ALL') movieParams.set('region', filters.region);

  const tvParams = new URLSearchParams(common);
  tvParams.set('first_air_date.gte', filters.date);
  tvParams.set('first_air_date.lte', filters.date);
  tvParams.set('sort_by', 'first_air_date.asc');

  if (filters.type === 'movie') {
    const data = await tmdb<CatalogResult>(`/discover/movie?${movieParams.toString()}`);
    return data.results.map(item => ({ ...item, media_type: 'movie' as const }));
  }
  if (filters.type === 'tv') {
    const data = await tmdb<CatalogResult>(`/discover/tv?${tvParams.toString()}`);
    return data.results.map(item => ({ ...item, media_type: 'tv' as const }));
  }
  const [movies, shows] = await Promise.all([
    tmdb<CatalogResult>(`/discover/movie?${movieParams.toString()}`),
    tmdb<CatalogResult>(`/discover/tv?${tvParams.toString()}`),
  ]);
  return [
    ...movies.results.map(item => ({ ...item, media_type: 'movie' as const })),
    ...shows.results.map(item => ({ ...item, media_type: 'tv' as const })),
  ].sort((a, b) => (a.release_date || a.first_air_date || '').localeCompare(b.release_date || b.first_air_date || ''));
}
