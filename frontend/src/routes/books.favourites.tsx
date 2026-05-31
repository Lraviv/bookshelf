import { createFileRoute } from '@tanstack/react-router';
import { BooksGrid } from '../components/BooksGrid';

export const Route = createFileRoute('/books/favourites')({
  component: () => <BooksGrid view={{ type: 'favourites' }} />,
});
