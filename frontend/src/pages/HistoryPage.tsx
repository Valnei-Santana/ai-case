import { PageHeader } from '../components/PageHeader';

/** Tela de histórico: análises anteriores com filtros e detalhes (implementação nos próximos commits). */
export function HistoryPage() {
  return (
    <PageHeader
      kicker="Histórico"
      title="Tudo o que foi analisado."
      description="Aqui ficará a lista de análises com filtros, paginação e detalhes."
    />
  );
}
