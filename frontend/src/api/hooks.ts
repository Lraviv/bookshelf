import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { booksApi, listsApi, statsApi, scrapeApi } from './client';
import type { BookCreate, BookUpdate, BookFilters, ReadingListCreate } from './client';
import toast from 'react-hot-toast';

export const useBooks = (filters: BookFilters = {}) =>
  useQuery({ queryKey: ['books', filters], queryFn: () => booksApi.list(filters) });

export const useBook = (id: number) =>
  useQuery({ queryKey: ['books', id], queryFn: () => booksApi.get(id), enabled: !!id });

export const useCreateBook = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: BookCreate) => booksApi.create(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['books'] }); qc.invalidateQueries({ queryKey: ['stats'] }); toast.success('Book added!'); },
    onError: () => toast.error('Failed to add book'),
  });
};

export const useUpdateBook = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: BookUpdate }) => booksApi.update(id, data),
    onSuccess: (_, { id }) => { qc.invalidateQueries({ queryKey: ['books'] }); qc.invalidateQueries({ queryKey: ['books', id] }); qc.invalidateQueries({ queryKey: ['stats'] }); toast.success('Book updated!'); },
    onError: () => toast.error('Failed to update book'),
  });
};

export const useDeleteBook = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => booksApi.delete(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['books'] }); qc.invalidateQueries({ queryKey: ['stats'] }); toast.success('Book removed'); },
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
