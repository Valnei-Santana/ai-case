import { Link } from 'react-router-dom';
import { PageHeader } from '../components/PageHeader';

export function NotFoundPage() {
  return (
    <>
      <PageHeader kicker="Erro 404" title="Página não encontrada." />
      <p>
        <Link to="/">Voltar para as plantas</Link>
      </p>
    </>
  );
}
