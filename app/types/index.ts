export interface ApiResponse<T> {
  data: T;
  message?: string;
  status: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  perPage: number;
}

export interface TitlebarPageMeta {
  title?: string;
  image?: string;
  icon?: string;
  rounded?: boolean;
  routePath?: string;
}

export interface SearchInputExpose {
  focus: () => void;
  blur: () => void;
}

export type Nullable<T> = T | null;
export type Optional<T> = T | undefined;
