"use client";

import { useState } from "react";
import { Check, Copy, Link2, MessageCircle } from "lucide-react";
import { trackEvent } from "@/lib/analytics/track";
import { usePreferences } from "@/components/providers/PreferencesProvider";

interface DirectBookingShareBarProps {
  propertyId: string;
  propertySlug: string;
  propertyTitle: string;
  corridor: string;
  variant?: "detail" | "compact";
}

export function DirectBookingShareBar({
  propertyId,
  propertySlug,
  propertyTitle,
  corridor,
  variant = "detail",
}: DirectBookingShareBarProps) {
  const { notify } = usePreferences();
  const [copied, setCopied] = useState(false);

  function buildDirectUrl(): string {
    const path = `/p/${propertySlug}?ref=direct_host`;
    if (typeof window === "undefined") return path;
    return `${window.location.origin}${path}`;
  }

  async function handleCopyLink() {
    const url = buildDirectUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
      notify(
        "¡Link de reserva directa copiado! Listo para enviar a tu inquilino.",
        "success",
        "check"
      );
    } catch {
      notify(`Copiá este enlace: ${url}`, "info", "sparkle");
    }

    trackEvent("direct_link_shared", {
      propertyId,
      corridor,
      metadata: {
        channel: "copy",
        ref: "direct_host",
        slug: propertySlug,
      },
    });
  }

  function handleShareWhatsApp() {
    const url = buildDirectUrl();
    const message = `Hola! Podés revisar disponibilidad, contrato digital, validación de portería y reservar directamente mi unidad "${propertyTitle}" (1 a 6 meses en ARS o USDT) desde este enlace: ${url}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;

    trackEvent("direct_link_shared", {
      propertyId,
      corridor,
      metadata: {
        channel: "whatsapp",
        ref: "direct_host",
        slug: propertySlug,
      },
    });

    if (typeof window !== "undefined") {
      window.open(waUrl, "_blank", "noopener,noreferrer");
    }
  }

  if (variant === "compact") {
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-3 space-y-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--text-primary)]">
          <Link2
            className="h-3.5 w-3.5 text-[var(--brand-primary)]"
            aria-hidden="true"
          />
          Link de reserva directa (?ref=direct_host)
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="btn-secondary-3d inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-[11px] font-extrabold"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span>¡Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copiar link de reserva directa</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="btn-primary-3d inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-[11px] font-extrabold"
          >
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Enviar por WhatsApp</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="surface-card border border-[var(--brand-primary)]/30 bg-[var(--surface-tint)]/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-0.5 min-w-0">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--brand-primary)]">
          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
          Modo anfitrión · Reserva directa sin intermediarios
        </span>
        <p className="text-xs text-[var(--text-secondary)]">
          Compartí este enlace con tus propios leads o renovaciones para cerrar
          contrato digital, DNI y cobro en ARS o USDT.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => void handleCopyLink()}
          className="btn-secondary-3d inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold whitespace-nowrap"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              <span>¡Link copiado!</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copiar link de reserva directa</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleShareWhatsApp}
          className="btn-primary-3d inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold whitespace-nowrap"
        >
          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Enviar por WhatsApp</span>
        </button>
      </div>
    </div>
  );
}
