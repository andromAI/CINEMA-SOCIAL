import type { MediaItem, MediaType } from './types';

const API_KEY = import.meta.env.VITE_TMDB_API_KEY;
const BASE = 'https://api.themoviedb.org/3';
const IMAGE = 'https://image.tmdb.org/t/p';

export const imageUrl = (path: string | null | undefined, size = 'w500') =>
  path ? `${IMAGE}/${size}${path}` : '';

async function tmdb<T>(path: string): Promise<T> {
  if (!API_KEY) throw new Error('TMDB_KEY_MISSING');
  const response = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${API_KEY}`, accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`TMDB_${response.status}`);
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

export async function getDetails(id: number, type: MediaType) {
  return tmdb<MediaItem & { genres?: { id: number; name: string }[]; runtime?: number; number_of_seasons?: number; number_of_episodes?: number; status?: string; tagline?: string; homepage?: string; production_companies?: { id: number; name: string; logo_path: string | null; origin_country: string }[]; credits?: { cast?: { id: number; name: string; character?: string; profile_path: string | null }[]; crew?: { id: number; name: string; job?: string; department?: string; profile_path: string | null }[] } }>(`/${type}/${id}?append_to_response=credits,external_ids&language=en-US`);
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
