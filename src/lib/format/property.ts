/**
 * Normaliza la velocidad de Wi-Fi declarada evitando concatenaciones accidentales
 * (como prefijos numéricos pegados, p. ej. "2300 Mbps") y asegurando un entero válido.
 */
export function sanitizeWifiSpeedMbps(
  raw: number | string | null | undefined
): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const parsed = typeof raw === "number" ? raw : Number(String(raw).trim());
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  const rounded = Math.round(parsed);
  return Math.min(2000, Math.max(10, rounded));
}

export function formatWifiSpeedLabel(
  raw: number | string | null | undefined
): string {
  const clean = sanitizeWifiSpeedMbps(raw);
  return clean !== null ? `Wi-Fi ${clean} Mbps` : "Wi-Fi declarado";
}
