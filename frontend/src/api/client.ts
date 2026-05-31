import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
export const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('bookshelf_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ─── Types ────────────────────────────────────────────────────────────────────

export type BookStatus = 'read' | 'reading' | 'want_to_read';

export interface Book {
  id: number;
  title: string;
  author: string;
  source_site: string;
  source_url: string | null;
  rating: number | null;
  description: string | null;
  cover_url: string | null;
  tags: string[];
  is_favourite: boolean;
  status: BookStatus;
  date_read: string | null;
  date_added: string;
  notes: string | null;
  page_count: number | null;
  language: string | null;
  list_ids: number[];
}

export interface BookCreate {
  title: string;
  author: string;
  source_site: string;
  source_url?: string;
  rating?: number;
  description?: string;
  cover_url?: string;
  tags: string[];
  is_favourite: boolean;
  status: BookStatus;
  date_read?: string;
  notes?: string;
  page_count?: number;
  language?: string;
}

export type BookUpdate = Partial<BookCreate>;

export interface ReadingList {
  id: number;
  name: string;
  description: string | null;
  color: string;
  icon: string | null;
  created_at: string;
  book_count: number;
}

export interface ReadingListCreate {
  name: string;
  description?: string;
  color: string;
  icon?: string;
}

export interface Stats {
  total_books: number;
  books_read: number;
  books_reading: number;
  books_want_to_read: number;
  favourites: number;
  avg_rating: number | null;
  top_sources: { source: string; count: number }[];
  top_tags: { tag: string; count: number }[];
  books_by_month: { month: string; count: number }[];
}

export interface BooksResponse {
  items: Book[];
  total: number;
  skip: number;
  limit: number;
}

export interface BookFilters {
  search?: string;
  status?: BookStatus;
  favourite?: boolean;
  tag?: string;
  source?: string;
  list_id?: number;
  sort_by?: 'date_added' | 'date_read' | 'title' | 'author' | 'rating';
  sort_dir?: 'asc' | 'desc';
  skip?: number;
  limit?: number;
}

// ─── API calls ────────────────────────────────────────────────────────────────

export const booksApi = {
  list: (filters: BookFilters = {}) =>
    api.get<BooksResponse>('/books', { params: filters }).then(r => r.data),

  get: (id: number) =>
    api.get<Book>(`/books/${id}`).then(r => r.data),

  create: (data: BookCreate) =>
    api.post<Book>('/books', data).then(r => r.data),

  update: (id: number, data: BookUpdate) =>
    api.patch<Book>(`/books/${id}`, data).then(r => r.data),

  delete: (id: number) =>
    api.delete(`/books/${id}`),

  toggleFavourite: (id: number) =>
    api.post<Book>(`/books/${id}/favourite`).then(r => r.data),
};

export const listsApi = {
  getAll: () =>
    api.get<ReadingList[]>('/lists').then(r => r.data),

  create: (data: ReadingListCreate) =>
    api.post<ReadingList>('/lists', data).then(r => r.data),

  update: (id: number, data: Partial<ReadingListCreate>) =>
    api.patch<ReadingList>(`/lists/${id}`, data).then(r => r.data),

  delete: (id: number) =>
    api.delete(`/lists/${id}`),

  addBook: (listId: number, bookId: number) =>
    api.post(`/lists/${listId}/books/${bookId}`),

  removeBook: (listId: number, bookId: number) =>
    api.delete(`/lists/${listId}/books/${bookId}`),
};

export const statsApi = {
  get: () => api.get<Stats>('/stats').then(r => r.data),
};

export const scrapeApi = {
  archive: (url: string) => 
    api.get<Partial<BookCreate>>('/scrape/archive', { params: { url } }).then(r => r.data),
  generateCover: (prompt: string) =>
    api.get<{cover_url: string}>('/generate-cover', { params: { prompt } }).then(r => r.data),
};

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  country_code: string | null;
  gender: string | null;
  image_url: string | null;
  is_verified: boolean;
}

export type UserUpdate = Partial<Omit<User, 'id' | 'username' | 'is_verified'>>;

export const authApi = {
  register: (data: Record<string, any>) =>
    api.post('/auth/register', data).then(r => r.data),
  login: (data: URLSearchParams) =>
    api.post<{ access_token: string }>('/auth/token', data, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    }).then(r => r.data),
  verifyEmail: (token: string) =>
    api.get('/auth/verify-email', { params: { token } }).then(r => r.data),
  getMe: () =>
    api.get<User>('/auth/me').then(r => r.data),
  updateMe: (data: UserUpdate) =>
    api.patch<User>('/auth/me', data).then(r => r.data),
};
