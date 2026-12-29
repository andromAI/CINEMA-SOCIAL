export type MediaType = 'movie' | 'tv';
export interface MediaItem {
  id: number;
  title?: string;
  name?: string;
  overview?: string;
  poster_path: string | null;
  backdrop_path?: string | null;
  vote_average?: number;
  release_date?: string;
  first_air_date?: string;
  media_type?: MediaType;
}
export interface FeedPost {
  id: number;
  user: string;
  handle: string;
  avatar: string;
  time: string;
  body: string;
  title: string;
  rating: number;
  likes: number;
  comments: number;
  poster: string;
  liked?: boolean;
}
