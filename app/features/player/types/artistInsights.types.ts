import type { SearchResult } from '@/features/search/types/search.types';

export interface ArtistConcert {
  id: string;
  title: string;
  datetime: string;
  venueName: string;
  city: string;
  country: string;
  url: string;
  offersUrl?: string;
}

export interface ArtistExternalLink {
  label: string;
  url: string;
}

export interface ArtistExtrasResponse {
  bio?: string;
  origin?: string;
  activeYears?: string;
  genres: string[];
  concerts: ArtistConcert[];
  externalLinks: ArtistExternalLink[];
}

export interface ArtistInsight {
  id: string;
  name: string;
  thumbnailUrl: string;
  bannerUrl?: string;
  description?: string;
  originalDescription?: string;
  isTranslated?: boolean;
  origin?: string;
  activeYears?: string;
  genres: string[];
  concerts: ArtistConcert[];
  topSongs: SearchResult[];
  albums: SearchResult[];
  externalLinks: ArtistExternalLink[];
  isLoading?: boolean;
}

export interface FormattedConcertDate {
  month: string;
  day: string;
  time: string;
}

export interface FormattedArtistConcert extends ArtistConcert {
  formattedDate: FormattedConcertDate;
  locationLabel: string;
}
