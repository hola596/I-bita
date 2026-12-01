export type ActiveCorridorKey = "CABA" | "NEUQUEN";

/**
 * Corredor único activo de operación para validar I-bita con las primeras 10 unidades reales.
 * Cambiá este valor entre "CABA" y "NEUQUEN" para alternar toda la Home, los filtros,
 * los textos del piloto y el sitemap sin tocar componentes.
 */
export const ACTIVE_CORRIDOR: ActiveCorridorKey = "CABA";

export interface CorridorConfig {
  key: ActiveCorridorKey;
  dbCorridor: "CABA" | "VACA_MUERTA";
  displayName: string;
  shortName: string;
  neighborhoods: readonly string[];
  defaultMonthlyRateArs: number;
  defaultMonthlyRateUsdt: number;
}

export const CORRIDOR_CONFIGS: Record<ActiveCorridorKey, CorridorConfig> = {
  CABA: {
    key: "CABA",
    dbCorridor: "CABA",
    displayName: "CABA (Palermo, Recoleta, Belgrano)",
    shortName: "CABA",
    neighborhoods: ["Palermo", "Recoleta", "Belgrano"],
    defaultMonthlyRateArs: 1_560_000,
    defaultMonthlyRateUsdt: 1_300,
  },
  NEUQUEN: {
    key: "NEUQUEN",
    dbCorridor: "VACA_MUERTA",
    displayName: "Neuquén Capital · Añelo / Vaca Muerta",
    shortName: "Neuquén · Vaca Muerta",
    neighborhoods: ["Neuquén Capital", "Añelo", "Vaca Muerta"],
    defaultMonthlyRateArs: 1_800_000,
    defaultMonthlyRateUsdt: 1_500,
  },
};

export const ACTIVE_CORRIDOR_CONFIG: CorridorConfig =
  CORRIDOR_CONFIGS[ACTIVE_CORRIDOR];
