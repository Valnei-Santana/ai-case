import { useState } from 'react';
import { Link } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { useDeletePlant, usePlants } from '../api/plants';
import type { Plant } from '../api/types';
import { Notice } from '../components/Notice';
import { PageHeader } from '../components/PageHeader';
import { PlantCard } from '../components/PlantCard';
import { PlantForm } from '../components/PlantForm';
import '../styles/plants.css';

export function PlantsPage() {
  const plants = usePlants();
  const removePlant = useDeletePlant();
  const [formVersion, setFormVersion] = useState(0);
  const [message, setMessage] = useState<string | null>(null);

  function handleSaved(plant: Plant) {
    setMessage(`${plant.name} cadastrada.`);
    setFormVersion((version) => version + 1);
  }

  function handleDelete(plant: Plant) {
    const confirmed = window.confirm(
      `Excluir ${plant.name}? O histórico de análises desta planta será mantido.`,
    );
    if (!confirmed) return;
    removePlant.mutate(plant.id, {
      onSuccess: () => setMessage(`${plant.name} excluída.`),
    });
  }

  const plantList = plants.data ?? [];

  return (
    <>
      <div className="plants-header">
        <PageHeader
          kicker="Plantas"
          title="Cada planta, com seus limites."
          description="Os limites ideais de temperatura, umidade e luminosidade de cada planta são a base de todas as análises."
        />
        <Link to="/historico" className="btn btn--small">
          Todas as análises →
        </Link>
      </div>

      <div aria-live="polite">
        {message && <Notice tone="success">{message}</Notice>}
        {removePlant.isError && <Notice tone="error">{errorMessage(removePlant.error)}</Notice>}
      </div>

      <div className="plants-layout">
        <section className="plant-grid" aria-label="Plantas cadastradas" aria-busy={plants.isLoading}>
          {plants.isLoading && <p className="panel empty-state">Carregando plantas…</p>}
          {plants.isError && <Notice tone="error">{errorMessage(plants.error)}</Notice>}
          {plants.isSuccess && plantList.length === 0 && (
            <p className="panel empty-state">
              Nenhuma planta cadastrada ainda. Use o formulário ao lado para cadastrar a primeira.
            </p>
          )}
          {plantList.map((plant) => (
            <PlantCard
              key={plant.id}
              plant={plant}
              onDelete={handleDelete}
              deleting={removePlant.isPending && removePlant.variables === plant.id}
            />
          ))}
        </section>

        <aside className="panel plants-form">
          <PlantForm
            key={formVersion}
            plant={null}
            onSaved={handleSaved}
            onCancel={() => setFormVersion((version) => version + 1)}
          />
        </aside>
      </div>
    </>
  );
}
