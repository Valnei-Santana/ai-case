import { Luminosity } from '@prisma/client';

// Samambaia com os parâmetros do enunciado; as demais são fictícias.
export const SEED_PLANTS = [
  {
    name: 'Samambaia',
    species: 'Nephrolepis exaltata',
    temperatureMin: 18,
    temperatureMax: 28,
    humidityMin: 50,
    humidityMax: 80,
    luminosity: Luminosity.INDIRECT,
  },
  {
    name: 'Jiboia',
    species: 'Epipremnum aureum',
    temperatureMin: 18,
    temperatureMax: 30,
    humidityMin: 40,
    humidityMax: 70,
    luminosity: Luminosity.INDIRECT,
  },
  {
    name: 'Espada-de-são-jorge',
    species: 'Dracaena trifasciata',
    temperatureMin: 15,
    temperatureMax: 32,
    humidityMin: 30,
    humidityMax: 60,
    luminosity: Luminosity.DIRECT,
  },
  {
    name: 'Lírio-da-paz',
    species: 'Spathiphyllum wallisii',
    temperatureMin: 18,
    temperatureMax: 27,
    humidityMin: 50,
    humidityMax: 75,
    luminosity: Luminosity.LOW,
  },
];
