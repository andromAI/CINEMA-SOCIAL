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

export async function getDetails(id: number, type: MediaType) {
  return tmdb<MediaItem & { genres?: { id: number; name: string }[]; runtime?: number; number_of_seasons?: number }>(`/${type}/${id}?language=en-US`);
}
