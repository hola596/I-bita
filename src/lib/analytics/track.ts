"use client";

import { ACTIVE_CORRIDOR } from "@/config/corridor";
import type { AnalyticsEventName } from "./events";

export interface TrackEventOptions {
  corridor?: string | null;
  propertyId?: string | null;
  currency?: "ARS" | "USDT" | null;
  metadata?: Record<string, unknown>;
}

/**
 * Envía telemetría liviana de Lean Startup sin bloquear nunca la interfaz de usuario.
 */
export function trackEvent(
  eventName: AnalyticsEventName,
  options: TrackEventOptions = {}
): void {
  if (typeof window === "undefined") return;

  try {
    const payload = JSON.stringify({
      eventName,
      corridor: options.corridor ?? ACTIVE_CORRIDOR,
      propertyId: options.propertyId ?? null,
      currency: options.currency ?? null,
      metadata: options.metadata ?? {},
    });

    if (typeof navigator.sendBeacon === "function") {
      const blob = new Blob([payload], { type: "application/json" });
      const sent = navigator.sendBeacon("/api/analytics/track", blob);
      if (sent) return;
    }

    void fetch("/api/analytics/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Nunca romper el flujo principal si falla la telemetría
  }
}
