import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { booksApi, listsApi, statsApi, scrapeApi, charactersApi, shipsApi, getFacets, getAuthors, summarize } from './client';
import type { BookCreate, BookUpdate, BookFilters, ReadingListCreate, CharacterCreate } from './client';
import toast from 'react-hot-toast';

export const useBooks = (filters: BookFilters = {}) =>
  useQuery({ queryKey: ['books', filters], queryFn: () => booksApi.list(filters) });

export const useBook = (id: number) =>
  useQuery({ queryKey: ['books', id], queryFn: () => booksApi.get(id), enabled: !!id });

export const useCreateBook = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: BookCreate) => booksApi.create(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['books'] }); qc.invalidateQueries({ queryKey: ['stats'] }); qc.invalidateQueries({ queryKey: ['ships'] }); toast.success('Book added!'); },
    onError: () => toast.error('Failed to add book'),
  });
};

export const useUpdateBook = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: BookUpdate }) => booksApi.update(id, data),
    onSuccess: (_, { id }) => { qc.invalidateQueries({ queryKey: ['books'] }); qc.invalidateQueries({ queryKey: ['books', id] }); qc.invalidateQueries({ queryKey: ['stats'] }); qc.invalidateQueries({ queryKey: ['ships'] }); toast.success('Book updated!'); },
    onError: () => toast.error('Failed to update book'),
  });
};

export const useDeleteBook = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => booksApi.delete(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['books'] }); qc.invalidateQueries({ queryKey: ['stats'] }); qc.invalidateQueries({ queryKey: ['ships'] }); toast.success('Book removed'); },
    onError: () => toast.error('Failed to delete book'),
  });
};

export const useToggleFavourite = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => booksApi.toggleFavourite(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['books'] }); qc.invalidateQueries({ queryKey: ['stats'] }); },
  });
};

export const useLists = () =>
  useQuery({ queryKey: ['lists'], queryFn: listsApi.getAll });

export const useCreateList = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: ReadingListCreate) => listsApi.create(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['lists'] }); toast.success('List created!'); },
  });
};

export const useUpdateList = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<ReadingListCreate> }) => listsApi.update(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['lists'] }),
  });
};

export const useDeleteList = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => listsApi.delete(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['lists'] }); qc.invalidateQueries({ queryKey: ['books'] }); toast.success('List deleted'); },
  });
};

export const useAddBookToList = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ listId, bookId }: { listId: number; bookId: number }) => listsApi.addBook(listId, bookId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['books'] }); qc.invalidateQueries({ queryKey: ['lists'] }); toast.success('Added to list'); },
  });
};

export const useRemoveBookFromList = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ listId, bookId }: { listId: number; bookId: number }) => listsApi.removeBook(listId, bookId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['books'] }); qc.invalidateQueries({ queryKey: ['lists'] }); },
  });
};

export const useStats = () =>
  useQuery({ queryKey: ['stats'], queryFn: statsApi.get });

export const useScrapeArchive = () => {
  return useMutation({
    mutationFn: (url: string) => scrapeApi.archive(url),
    onError: (error: any) => {
      toast.error(error?.message || 'Failed to import from Archive');
    },
  });
};

export const useGenerateCover = () => {
  return useMutation({
    mutationFn: (prompt: string) => scrapeApi.generateCover(prompt),
  });
};

// Local data changed wholesale (backup import / clear) – refetch everything.
export const useInvalidateAll = () => {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
};

// ─── Characters ──────────────────────────────────────────────────────────────

export const useCharacters = () =>
  useQuery({ queryKey: ['characters'], queryFn: charactersApi.getAll });

const invalidateCharacterData = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ['characters'] });
  qc.invalidateQueries({ queryKey: ['ships'] });
  qc.invalidateQueries({ queryKey: ['books'] });
  qc.invalidateQueries({ queryKey: ['stats'] });
};

export const useCreateCharacter = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CharacterCreate) => charactersApi.create(data),
    onSuccess: () => invalidateCharacterData(qc),
    onError: (e: Error) => toast.error(e.message || 'Failed to add character'),
  });
};

export const useUpdateCharacter = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<CharacterCreate> }) => charactersApi.update(id, data),
    onSuccess: () => invalidateCharacterData(qc),
    onError: (e: Error) => toast.error(e.message || 'Failed to update character'),
  });
};

export const useDeleteCharacter = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => charactersApi.delete(id),
    onSuccess: () => { invalidateCharacterData(qc); toast.success('Character removed'); },
  });
};

/** id → character, for rendering avatars on books. */
export const useCharacterMap = () => {
  const { data } = useCharacters();
  return useMemo(() => new Map((data ?? []).map(c => [c.id, c])), [data]);
};

export const charactersOf = <T,>(ids: number[] | undefined, map: Map<number, T>) =>
  (ids ?? []).map(id => map.get(id)).filter((c): c is T => !!c);

// ─── Ships ───────────────────────────────────────────────────────────────────

export const useShips = () =>
  useQuery({ queryKey: ['ships'], queryFn: shipsApi.list });

export const useSetShipName = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, name }: { key: string; name: string }) => shipsApi.setName(key, name),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['ships'] }); qc.invalidateQueries({ queryKey: ['stats'] }); },
  });
};

export const useFacets = () =>
  useQuery({ queryKey: ['books', 'facets'], queryFn: getFacets });

// ─── Progress & rereads ──────────────────────────────────────────────────────

const invalidateBooks = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ['books'] });
  qc.invalidateQueries({ queryKey: ['stats'] });
};

export const useBumpProgress = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, delta }: { id: number; delta: number }) => booksApi.bumpProgress(id, delta),
    onSuccess: () => invalidateBooks(qc),
  });
};

export const useFinishBook = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => booksApi.finish(id),
    onSuccess: () => { invalidateBooks(qc); toast.success('Marked as read 🎉'); },
  });
};

export const useStartReread = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => booksApi.startReread(id),
    onSuccess: () => { invalidateBooks(qc); toast.success('Reread started – back to chapter 0'); },
  });
};

export const useAuthors = () =>
  useQuery({ queryKey: ['books', 'authors'], queryFn: getAuthors });

export const useSummary = (filters: BookFilters, enabled = true) =>
  useQuery({ queryKey: ['books', 'summary', filters], queryFn: () => summarize(filters), enabled });
