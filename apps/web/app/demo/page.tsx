import type { Metadata } from 'next';
import { TableroDemo } from '@/components/tablero/TableroDemo';

export const metadata: Metadata = {
  title: 'Demo: incendio en bodega de neumáticos',
};

export default function PaginaDemo() {
  return <TableroDemo />;
}
