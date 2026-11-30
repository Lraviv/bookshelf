import { createFileRoute } from '@tanstack/react-router';
import { BooksGrid } from '../components/BooksGrid';

export const Route = createFileRoute('/books/incomplete')({
  component: () => <BooksGrid view={{ type: 'incomplete' }} />,
});
