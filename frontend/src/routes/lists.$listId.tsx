import { createFileRoute } from '@tanstack/react-router';
import { BooksGrid } from '../components/BooksGrid';

const ListComponent = () => {
  const { listId } = Route.useParams();
  return <BooksGrid view={{ type: 'list', id: Number(listId) }} />;
};

export const Route = createFileRoute('/lists/$listId')({
  component: ListComponent,
});
