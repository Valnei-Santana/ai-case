import { PageHeader } from '../components/PageHeader';

/** Tela de análise: registro da leitura, diagnóstico e prescrição (implementação nos próximos commits). */
export function AnalysisPage() {
  return (
    <PageHeader
      kicker="Análise"
      title="O que o ambiente diz sobre a planta."
      description="Aqui ficarão o registro das condições, o diagnóstico e a prescrição de cuidados."
    />
  );
}
