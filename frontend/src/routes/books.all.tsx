import { createFileRoute } from '@tanstack/react-router';
import { BooksGrid } from '../components/BooksGrid';

export const Route = createFileRoute('/books/all')({
  component: () => <BooksGrid view={{ type: 'all' }} />,
});
