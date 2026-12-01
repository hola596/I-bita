"use client";

import { useMemo, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Coins,
  FileSignature,
  Heart,
  MapPin,
  Moon,
  ShieldCheck,
  Sun,
  Type,
  Users,
  Wifi,
  X,
} from "lucide-react";
import { ACTIVE_CORRIDOR_CONFIG } from "@/config/corridor";
import {
  PRICING_CONFIG,
  simulateMidTermStay,
  type MidTermDurationMonths,
} from "@/config/pricing";
import { trackEvent } from "@/lib/analytics/track";
import { formatWifiSpeedLabel } from "@/lib/format/property";
import { convertCurrencyAmount } from "@/lib/math/money";
import { Icon3D } from "@/components/ui/Icon3D";
import { AchievementBanner } from "@/components/ui/AchievementBanner";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import type { PublicHomePropertySummary } from "@/app/page";
import { ComplianceInfoTooltip } from "@/components/ui/ComplianceInfoTooltip";

interface HomeExperienceClientProps {
  availableProperties?: PublicHomePropertySummary[];
  userFirstName?: string | null;
}

type CategoryFilterId = "ALL" | "CONSORCIO" | "USDT" | string;

const HERO_IMAGE_URL =
  "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=85&fm=webp";
const COLLAGE_LEFT_URL =
  "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80&fm=webp";
const COLLAGE_CENTER_URL =
  "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80&fm=webp";
const COLLAGE_RIGHT_URL =
  "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80&fm=webp";
const HOST_BANNER_URL =
  "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80&fm=webp";

const TRUST_PILLARS = [
  {
    icon: CalendarDays,
    title: "Solo media estadía (1–6m)",
    description: "Sin rotación turística ni problemas con el consorcio.",
    tooltip:
      "I-bita opera exclusivamente estadías de 30 a 180 noches para preservar la convivencia tranquila de cada edificio.",
  },
  {
    icon: ShieldCheck,
    title: "Pase de portería con DNI",
    description: "Validación previa de identidad antes del check-in.",
    tooltip:
      "Cada adulto valida su DNI argentino y selfie en vivo antes de recibir el código de ingreso y el pase de portería.",
  },
  {
    icon: FileSignature,
    title: "Contrato digital directo",
    description: "Listo para firmar entre anfitrión y huésped.",
    tooltip:
      "Acuerdo temporario directo celebrado entre Anfitrión y Huésped conforme al Art. 1199 del CCyC.",
  },
  {
    icon: Coins,
    title: "Cobros en ARS o USDT",
    description: "Pesos locales sin dólar tarjeta o acreditación en USDT.",
    tooltip:
      "Valores claros en Pesos Argentinos (ARS) o dólares digitales (USDT) sin recargos sorpresa del dólar tarjeta.",
  },
] as const;

const SIMULATOR_DURATIONS: ReadonlyArray<{
  months: MidTermDurationMonths;
  label: string;
  subtitle: string;
}> = [
  { months: 1, label: "1 mes", subtitle: "30 noches" },
  { months: 3, label: "3 meses", subtitle: "90 noches" },
  { months: 6, label: "6 meses", subtitle: "180 noches" },
];

function normalizeText(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function isNextImageConfiguredHost(url: string): boolean {
  return (
    url.startsWith("/") ||
    url.includes("images.unsplash.com") ||
    url.includes(".supabase.co")
  );
}

function formatMoney(amount: number, currency: "ARS" | "USDT"): string {
  if (currency === "USDT") {
    return `${amount.toLocaleString("es-AR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })} USDT`;
  }
  return `$ ${Math.round(amount).toLocaleString("es-AR")} ARS`;
}

function calculateMonthlyEstimate(
  nightlyRate: number,
  monthlyDiscountPct: number,
  baseCurrency: "ARS" | "USD" | "USDT",
  targetCurrency: "ARS" | "USDT"
): number {
  const convertedNight = Number(
    convertCurrencyAmount(
      nightlyRate,
      baseCurrency,
      targetCurrency,
      PRICING_CONFIG.arsPerUsdtRate
    )
  );
  const discountFactor = Math.max(0.4, 1 - monthlyDiscountPct / 100);
  return Math.round(convertedNight * 30 * discountFactor);
}

export function HomeExperienceClient({
  availableProperties = [],
  userFirstName = null,
}: HomeExperienceClientProps) {
  const {
    theme,
    toggleTheme,
    readingSize,
    toggleReadingSize,
    currency,
    setCurrency,
    notify,
  } = usePreferences();

  const [heroMonths, setHeroMonths] = useState<number>(3);
  const [guestsCount, setGuestsCount] = useState<number>(1);
  const [activeFilter, setActiveFilter] = useState<CategoryFilterId>("ALL");
  const [simMonths, setSimMonths] = useState<MidTermDurationMonths>(3);
  const [savedIds, setSavedIds] = useState<string[]>([]);

  const categoryFilters = useMemo(() => {
    return [
      { id: "ALL", label: `Todas en ${ACTIVE_CORRIDOR_CONFIG.shortName}` },
      ...ACTIVE_CORRIDOR_CONFIG.neighborhoods.map((zone) => ({
        id: zone,
        label: zone,
      })),
      { id: "CONSORCIO", label: "Edificio amigable" },
      { id: "USDT", label: "Acepta USDT" },
    ];
  }, []);

  const filteredProperties = useMemo(() => {
    return availableProperties.filter((prop) => {
      if (prop.maxAdults < guestsCount) {
        return false;
      }

      if (activeFilter === "CONSORCIO" && !prop.isConsortiumFriendly) {
        return false;
      }
      if (activeFilter === "USDT" && !prop.acceptsUsdt) {
        return false;
      }
      if (
        activeFilter !== "ALL" &&
        activeFilter !== "CONSORCIO" &&
        activeFilter !== "USDT"
      ) {
        const haystack = normalizeText(
          `${prop.title} ${prop.addressLine} ${prop.unitIdentifier}`
        );
        if (!haystack.includes(normalizeText(activeFilter))) {
          return false;
        }
      }

      return true;
    });
  }, [availableProperties, guestsCount, activeFilter]);

  const featuredProperty = availableProperties[0] ?? null;

  const simulation = useMemo(() => {
    const monthlyRateArs = featuredProperty
      ? calculateMonthlyEstimate(
          featuredProperty.nightlyRate,
          featuredProperty.monthlyDiscountPct,
          featuredProperty.baseCurrency,
          "ARS"
        )
      : ACTIVE_CORRIDOR_CONFIG.defaultMonthlyRateArs;

    const monthlyRateUsdt = featuredProperty
      ? calculateMonthlyEstimate(
          featuredProperty.nightlyRate,
          featuredProperty.monthlyDiscountPct,
          featuredProperty.baseCurrency,
          "USDT"
        )
      : ACTIVE_CORRIDOR_CONFIG.defaultMonthlyRateUsdt;

    return simulateMidTermStay({
      months: simMonths,
      currency,
      monthlyRateArs,
      monthlyRateUsdt,
    });
  }, [featuredProperty, simMonths, currency]);

  const scrollToCatalog = () => {
    const el = document.getElementById("alojamientos-disponibles");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleHeroSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (heroMonths === 1 || heroMonths === 3 || heroMonths === 6) {
      setSimMonths(heroMonths);
    }
    scrollToCatalog();
  };

  const handleToggleSimulatorCurrency = (next: "ARS" | "USDT") => {
    setCurrency(next);
    trackEvent("simulator_currency_toggled", {
      corridor: ACTIVE_CORRIDOR_CONFIG.key,
      currency: next,
      metadata: {
        duration: `${simMonths}m`,
        months: simMonths,
        nights: simMonths * 30,
      },
    });
  };

  const handleSelectSimulatorDuration = (months: MidTermDurationMonths) => {
    setSimMonths(months);
    setHeroMonths(months);
    trackEvent("simulator_currency_toggled", {
      corridor: ACTIVE_CORRIDOR_CONFIG.key,
      currency,
      metadata: {
        duration: `${months}m`,
        months,
        nights: months * 30,
      },
    });
  };

  const handleToggleFavorite = (propId: string, propTitle: string) => {
    setSavedIds((prev) => {
      const exists = prev.includes(propId);
      const next = exists
        ? prev.filter((id) => id !== propId)
        : [...prev, propId];
      notify(
        exists
          ? `Quitaste "${propTitle}" de tus guardados.`
          : `Guardaste "${propTitle}" en favoritos.`,
        exists ? "info" : "success",
        "sparkle"
      );
      return next;
    });
  };

  const resetFilters = () => {
    setActiveFilter("ALL");
    setGuestsCount(1);
  };

  const hasActiveFilter = activeFilter !== "ALL" || guestsCount > 1;
  const useMobileCarousel = filteredProperties.length > 1;

  return (
    <div>
      {/* 1. PORTADA DE MEDIA ESTADÍA (1–6 MESES) Y RESERVA DIRECTA */}
      <section aria-labelledby="welcome-heading">
        <div className="mx-auto max-w-7xl px-0 sm:px-6 lg:px-8 pt-0 sm:pt-5">
          <div className="relative overflow-hidden rounded-b-[2rem] sm:rounded-[2.25rem] min-h-[540px] lg:min-h-[580px] shadow-2xl border-b sm:border border-white/15 bg-slate-950">
            <Image
              src={HERO_IMAGE_URL}
              alt="Departamento equipado para estadías de 1 a 6 meses en I-bita"
              fill
              priority
              sizes="100vw"
              className="object-cover object-center"
            />

            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/65 to-slate-950/92 lg:bg-gradient-to-r lg:from-slate-950/94 lg:via-slate-950/76 lg:to-slate-950/42"
            />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center px-5 pt-10 pb-11 sm:px-10 sm:py-12 lg:px-12 lg:py-14">
              {/* Columna izquierda: Posicionamiento claro + Buscador 1-6m + CTAs */}
              <div className="lg:col-span-7 space-y-6 text-white">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-slate-950/65 px-3.5 py-1.5 text-xs font-extrabold backdrop-blur-md">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full bg-emerald-400"
                  />
                  <span>
                    Argentina · Solo 1 a 6 meses · Edificios tranquilos
                  </span>
                </div>

                <h1
                  id="welcome-heading"
                  className="text-3xl sm:text-5xl lg:text-[3.2rem] font-extrabold tracking-tight leading-[1.08] text-white"
                >
                  {userFirstName ? (
                    <>
                      Hola,{" "}
                      <span className="text-[#ff6b86]">{userFirstName}</span>.{" "}
                      Estadías de 1 a 6 meses, sin conflictos en el edificio.
                    </>
                  ) : (
                    <>
                      Estadías de{" "}
                      <span className="text-[#ff6b86]">1 a 6 meses</span>, sin
                      conflictos en el edificio.
                    </>
                  )}
                </h1>

                <p className="max-w-xl text-sm sm:text-base text-white/90 leading-relaxed">
                  No somos para escapadas de fin de semana. Plataforma de
                  reserva directa con validación DNI en portería, contrato
                  digital y cobros claros en Pesos (ARS) o USDT.
                </p>

                {/* Buscador simplificado exclusivo de 1 a 6 meses */}
                <form
                  onSubmit={handleHeroSearchSubmit}
                  className="rounded-2xl lg:rounded-full border border-white/20 bg-slate-950/75 backdrop-blur-xl p-2 shadow-2xl"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                    <label className="inline-flex items-center gap-2 rounded-xl lg:rounded-full border border-white/15 bg-white/10 px-3.5 min-h-[46px] text-xs font-extrabold text-white">
                      <CalendarDays
                        className="h-4 w-4 text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-white/75 shrink-0">Duración:</span>
                      <select
                        id="hero-duration-select"
                        name="months"
                        aria-label="Duración de estadía (1 a 6 meses)"
                        value={heroMonths}
                        onChange={(e) => setHeroMonths(Number(e.target.value))}
                        className="w-full bg-transparent text-xs sm:text-sm font-extrabold text-white focus:outline-none cursor-pointer"
                      >
                        <option value={1} className="text-slate-900">
                          1 mes
                        </option>
                        <option value={2} className="text-slate-900">
                          2 meses
                        </option>
                        <option value={3} className="text-slate-900">
                          3 meses
                        </option>
                        <option value={4} className="text-slate-900">
                          4 meses
                        </option>
                        <option value={5} className="text-slate-900">
                          5 meses
                        </option>
                        <option value={6} className="text-slate-900">
                          6 meses
                        </option>
                      </select>
                    </label>

                    <label className="inline-flex items-center gap-2 rounded-xl lg:rounded-full border border-white/15 bg-white/10 px-3.5 min-h-[46px] text-xs font-extrabold text-white">
                      <Users
                        className="h-4 w-4 text-white/80 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-white/75 shrink-0">Huéspedes:</span>
                      <select
                        id="hero-guests-select"
                        name="guests"
                        aria-label="Cantidad de huéspedes"
                        value={guestsCount}
                        onChange={(e) => setGuestsCount(Number(e.target.value))}
                        className="w-full bg-transparent text-xs sm:text-sm font-extrabold text-white focus:outline-none cursor-pointer"
                      >
                        <option value={1} className="text-slate-900">
                          1 adulto
                        </option>
                        <option value={2} className="text-slate-900">
                          2 adultos
                        </option>
                        <option value={3} className="text-slate-900">
                          3 adultos
                        </option>
                        <option value={4} className="text-slate-900">
                          4+ adultos
                        </option>
                      </select>
                    </label>

                    <button
                      type="submit"
                      className="btn-primary-3d min-h-[46px] w-full rounded-xl lg:rounded-full px-5 text-xs sm:text-sm font-extrabold whitespace-nowrap inline-flex items-center justify-center gap-1.5"
                    >
                      <span>Ver unidades verificadas</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                </form>

                {/* CTAs principales */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl pt-1">
                  <a
                    href="#alojamientos-disponibles"
                    className="btn-primary-3d w-full min-h-[48px] px-5 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 rounded-2xl whitespace-nowrap"
                  >
                    <span>Ver unidades verificadas</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </a>

                  <Link
                    href="/onboarding/anfitrion"
                    className="w-full min-h-[48px] px-4 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center rounded-2xl border border-white/30 bg-white/15 text-white hover:bg-white/25 backdrop-blur-md transition-colors whitespace-nowrap"
                  >
                    Publicar mi departamento (Piloto sin costo)
                  </Link>
                </div>

                <p className="sm:hidden pt-1 flex items-center justify-center gap-1.5 text-xs font-bold text-white/75">
                  <span>Deslizá para ver unidades y simulador</span>
                  <ArrowDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </p>
              </div>

              {/* Columna derecha Desktop: Collage arquitectónico y unidad verificada o piloto activo */}
              <div className="hidden lg:flex lg:col-span-5 items-center justify-center">
                <div className="relative flex items-center justify-center py-2">
                  <div className="relative -rotate-6 -mr-10 mt-8 w-36 h-52 rounded-[1.5rem] overflow-hidden border-2 border-white/80 shadow-2xl shrink-0 bg-slate-900">
                    <Image
                      src={COLLAGE_LEFT_URL}
                      alt="Dormitorio equipado para estadías de 1 a 6 meses"
                      fill
                      sizes="144px"
                      className="object-cover"
                    />
                  </div>

                  {featuredProperty ? (
                    <div className="relative z-10 w-64 h-80 rounded-[1.75rem] overflow-hidden border-2 border-white shadow-[0_24px_48px_-12px_rgba(0,0,0,0.65)] shrink-0 bg-slate-900">
                      <Image
                        src={featuredProperty.coverUrl || COLLAGE_CENTER_URL}
                        alt={featuredProperty.coverAlt}
                        fill
                        sizes="256px"
                        unoptimized={
                          !isNextImageConfiguredHost(
                            featuredProperty.coverUrl || COLLAGE_CENTER_URL
                          )
                        }
                        className="object-cover"
                      />

                      <span className="badge-consorcio-friendly absolute top-3 left-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold shadow-xs">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        {featuredProperty.isConsortiumFriendly
                          ? "Edificio amigable"
                          : "Unidad verificada"}
                      </span>

                      <div className="absolute inset-x-2.5 bottom-2.5 rounded-2xl bg-white/95 backdrop-blur-md p-3 text-slate-900 shadow-lg space-y-1.5">
                        <p className="text-xs font-extrabold truncate">
                          {featuredProperty.title}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-600 truncate">
                          {ACTIVE_CORRIDOR_CONFIG.shortName} ·{" "}
                          {formatWifiSpeedLabel(featuredProperty.wifiSpeedMbps)}
                        </p>
                        <div className="flex items-center justify-between pt-0.5">
                          <span className="text-xs font-black text-[#d90b38]">
                            {formatMoney(
                              calculateMonthlyEstimate(
                                featuredProperty.nightlyRate,
                                featuredProperty.monthlyDiscountPct,
                                featuredProperty.baseCurrency,
                                currency
                              ),
                              currency
                            )}{" "}
                            <span className="font-bold text-slate-500">/ mes</span>
                          </span>
                          <Link
                            href={`/p/${featuredProperty.slug}`}
                            className="rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-[#d90b38] transition-colors whitespace-nowrap"
                          >
                            Ver →
                          </Link>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="relative z-10 w-64 h-80 rounded-[1.75rem] overflow-hidden border-2 border-white shadow-[0_24px_48px_-12px_rgba(0,0,0,0.65)] shrink-0 bg-slate-900">
                      <Image
                        src={COLLAGE_CENTER_URL}
                        alt={`Piloto verificado en ${ACTIVE_CORRIDOR_CONFIG.displayName}`}
                        fill
                        sizes="256px"
                        className="object-cover"
                      />
                      <span className="badge-consorcio-friendly absolute top-3 left-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold shadow-xs">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        Piloto · Primeras 10 unidades
                      </span>

                      <div className="absolute inset-x-2.5 bottom-2.5 rounded-2xl bg-white/95 backdrop-blur-md p-3.5 text-slate-900 shadow-lg space-y-2">
                        <p className="text-xs font-extrabold leading-snug">
                          {ACTIVE_CORRIDOR_CONFIG.displayName}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-600 leading-snug">
                          Solo 1 a 6 meses · DNI en portería · Contrato digital ·
                          ARS o USDT
                        </p>
                        <Link
                          href="/onboarding/anfitrion"
                          className="inline-flex w-full items-center justify-center rounded-xl bg-slate-900 px-3 py-2 text-[11px] font-extrabold text-white hover:bg-[#d90b38] transition-colors"
                        >
                          Sumar mi unidad gratis →
                        </Link>
                      </div>
                    </div>
                  )}

                  <div className="relative rotate-6 -ml-10 mt-8 w-36 h-52 rounded-[1.5rem] overflow-hidden border-2 border-white/80 shadow-2xl shrink-0 bg-slate-900">
                    <Image
                      src={COLLAGE_RIGHT_URL}
                      alt="Espacio de trabajo luminoso para estadías medias"
                      fill
                      sizes="144px"
                      className="object-cover"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4 pilares de confianza debajo del Hero */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-8">
          <ScrollReveal distance="sm">
            <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-4 px-4 pb-1 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-3.5 sm:overflow-visible sm:pb-0">
              {TRUST_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="min-w-[74vw] max-w-[280px] sm:min-w-0 sm:max-w-none snap-start flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 shadow-xs"
                  >
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-white shadow-sm">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1 text-xs sm:text-sm font-extrabold text-[var(--text-primary)] leading-tight">
                        <span>{pillar.title}</span>
                        <ComplianceInfoTooltip
                          label={`Detalle sobre ${pillar.title}`}
                          explanation={pillar.tooltip}
                        />
                      </p>
                      <p className="text-[11px] font-medium text-[var(--text-secondary)] leading-snug mt-0.5">
                        {pillar.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* CONTENIDO EDITORIAL PRINCIPAL */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-16 sm:space-y-20 py-12 sm:py-16 pb-20 sm:pb-16">
        {/* 2. UNIDADES VERIFICADAS EN CORREDOR ÚNICO O EMPTY STATE DEL PILOTO */}
        <ScrollReveal stepLabel="01 · Unidades verificadas">
          <section
            id="alojamientos-disponibles"
            aria-labelledby="featured-listings-heading"
            className="space-y-6 scroll-mt-24"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--brand-primary)]">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  Corredor activo: {ACTIVE_CORRIDOR_CONFIG.displayName}
                </span>
                <h2
                  id="featured-listings-heading"
                  className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]"
                >
                  Unidades verificadas de 1 a 6 meses (
                  {filteredProperties.length})
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                  Reserva directa en ARS o USDT con validación DNI en portería y
                  contrato digital incluido.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="btn-secondary-3d inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold whitespace-nowrap"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Limpiar filtros</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setCurrency(currency === "ARS" ? "USDT" : "ARS")
                  }
                  className="btn-secondary-3d inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-xs font-extrabold whitespace-nowrap"
                >
                  <Coins
                    className="h-3.5 w-3.5 text-[var(--brand-primary)]"
                    aria-hidden="true"
                  />
                  <span>
                    Mostrando en {currency === "ARS" ? "ARS $" : "USDT ₮"}
                  </span>
                </button>
              </div>
            </div>

            {availableProperties.length > 0 && (
              <div
                role="group"
                aria-label="Filtrar unidades en el corredor activo"
                className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
              >
                {categoryFilters.map((filter) => {
                  const isSelected = activeFilter === filter.id;
                  return (
                    <button
                      key={filter.id}
                      type="button"
                      onClick={() => setActiveFilter(filter.id)}
                      aria-pressed={isSelected}
                      className={`min-h-[40px] shrink-0 rounded-full px-4 text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? "bg-[var(--text-primary)] text-[var(--bg-primary)] shadow-xs"
                          : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--text-primary)]/40"
                      }`}
                    >
                      {filter.label}
                    </button>
                  );
                })}
              </div>
            )}

            {availableProperties.length === 0 ? (
              <div className="rounded-3xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8 sm:p-10 text-center space-y-5 shadow-[var(--shadow-card)]">
                <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--surface-tint)] text-[var(--brand-primary)]">
                  <Building2 className="h-7 w-7" aria-hidden="true" />
                </div>
                <div className="mx-auto max-w-2xl space-y-2">
                  <span className="badge-consorcio-friendly inline-block rounded-full px-3 py-1 text-xs font-extrabold">
                    Piloto Fundadores · Primeras 10 unidades reales
                  </span>
                  <h3 className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)]">
                    Estamos verificando las primeras 10 unidades en{" "}
                    {ACTIVE_CORRIDOR_CONFIG.displayName}.
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    ¿Tenés un departamento para estadías de 1 a 6 meses? Sumalo
                    gratis al piloto.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Link
                    href="/onboarding/anfitrion"
                    className="btn-primary-3d inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-6 text-sm font-extrabold"
                  >
                    <span>Postular mi unidad al piloto (2 min)</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ) : filteredProperties.length === 0 ? (
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8 text-center space-y-4">
                <p className="text-base font-extrabold text-[var(--text-primary)]">
                  No encontramos unidades con esa combinación de filtros.
                </p>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                  Probá quitando filtros para ver todas las unidades verificadas
                  en {ACTIVE_CORRIDOR_CONFIG.displayName}.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="btn-primary-3d inline-flex min-h-[46px] items-center justify-center rounded-full px-6 text-sm font-extrabold"
                >
                  Ver todas en {ACTIVE_CORRIDOR_CONFIG.shortName}
                </button>
              </div>
            ) : (
              <div
                className={
                  useMobileCarousel
                    ? "flex gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-5 sm:overflow-visible"
                    : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
                }
              >
                {filteredProperties.map((prop) => {
                  const isSaved = savedIds.includes(prop.id);
                  const monthlyEstimate = calculateMonthlyEstimate(
                    prop.nightlyRate,
                    prop.monthlyDiscountPct,
                    prop.baseCurrency,
                    currency
                  );

                  return (
                    <article
                      key={prop.id}
                      className={`${
                        useMobileCarousel
                          ? "min-w-[82vw] max-w-[340px] sm:min-w-0 sm:max-w-none snap-center"
                          : ""
                      } rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] overflow-hidden flex flex-col justify-between group hover:border-[var(--brand-primary)] transition-colors`}
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--bg-secondary)]">
                        <Link
                          href={`/p/${prop.slug}`}
                          className="relative block h-full w-full"
                        >
                          <Image
                            src={prop.coverUrl}
                            alt={prop.coverAlt}
                            fill
                            sizes="(max-width: 640px) 84vw, (max-width: 1024px) 50vw, 33vw"
                            unoptimized={
                              !isNextImageConfiguredHost(prop.coverUrl)
                            }
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        </Link>

                        <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5 pr-12">
                          {prop.isConsortiumFriendly && (
                            <span className="badge-consorcio-friendly inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold shadow-xs backdrop-blur-md">
                              <CheckCircle2
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                              />
                              Edificio amigable
                            </span>
                          )}
                          {prop.requiresInterview && (
                            <span className="inline-flex items-center rounded-full border border-white/25 bg-slate-950/75 px-2.5 py-1 text-[11px] font-extrabold text-white backdrop-blur-md">
                              Entrevista 1–6m
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleToggleFavorite(prop.id, prop.title)
                          }
                          aria-pressed={isSaved}
                          aria-label={
                            isSaved
                              ? `Quitar ${prop.title} de favoritos`
                              : `Guardar ${prop.title} en favoritos`
                          }
                          className="absolute top-3 right-3 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-slate-950/55 text-white backdrop-blur-md hover:bg-slate-950/80 transition-colors cursor-pointer"
                        >
                          <Heart
                            className={`h-4 w-4 ${
                              isSaved
                                ? "fill-[#ff385c] text-[#ff385c]"
                                : "text-white"
                            }`}
                            aria-hidden="true"
                          />
                        </button>

                        {prop.imageCount > 1 && (
                          <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-slate-950/75 px-2.5 py-0.5 text-[11px] font-extrabold text-white backdrop-blur-md">
                            1/{prop.imageCount}
                          </span>
                        )}
                      </div>

                      <div className="p-5 flex flex-1 flex-col justify-between gap-4">
                        <div className="space-y-2">
                          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)] truncate max-w-full">
                            <MapPin
                              className="h-3.5 w-3.5 text-[var(--brand-primary)] shrink-0"
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {ACTIVE_CORRIDOR_CONFIG.shortName} ·{" "}
                              {prop.addressLine}
                            </span>
                          </p>

                          <h3 className="text-base font-extrabold text-[var(--text-primary)] line-clamp-2 leading-snug">
                            <Link
                              href={`/p/${prop.slug}`}
                              className="hover:text-[var(--brand-primary)] transition-colors"
                            >
                              {prop.title}
                            </Link>
                          </h3>

                          {/* Insignias separadas claramente para evitar concatenación visual de números */}
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-bold text-[var(--text-secondary)]">
                            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-0.5">
                              <Users
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>
                                {prop.maxAdults}{" "}
                                {prop.maxAdults === 1 ? "adulto" : "adultos"}
                              </span>
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-0.5">
                              <Wifi
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>
                                {formatWifiSpeedLabel(prop.wifiSpeedMbps)}
                              </span>
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-0.5">
                              <Coins
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>{prop.acceptsUsdt ? "ARS · USDT" : "ARS $"}</span>
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
                          <div>
                            <span className="block text-[11px] font-bold text-[var(--text-secondary)]">
                              Valor mensual estimado
                            </span>
                            <span className="text-sm sm:text-base font-black text-[var(--text-primary)] whitespace-nowrap">
                              {formatMoney(monthlyEstimate, currency)}{" "}
                              <span className="text-xs font-bold text-[var(--text-secondary)]">
                                / mes
                              </span>
                            </span>
                          </div>

                          <Link
                            href={`/p/${prop.slug}`}
                            className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-[var(--text-primary)] px-4 text-xs font-extrabold text-[var(--bg-primary)] group-hover:bg-[var(--brand-primary)] group-hover:text-white transition-colors whitespace-nowrap"
                          >
                            Ver unidad →
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </ScrollReveal>

        {/* 3. SIMULADOR DE MEDIA ESTADÍA (1, 3 o 6 MESES · ARS / USDT) */}
        <section
          id="experiencia-central"
          aria-labelledby="core-experience-heading"
          className="space-y-8 scroll-mt-24"
        >
          <ScrollReveal stepLabel="02 · Simulador 1 a 6 meses">
            <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 sm:p-8 shadow-[var(--shadow-card)] space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
                <div className="flex items-center gap-3.5">
                  <Icon3D name="compass" size="lg" />
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--brand-primary)]">
                      Simulador transparente · {ACTIVE_CORRIDOR_CONFIG.shortName}
                    </span>
                    <h2
                      id="core-experience-heading"
                      className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]"
                    >
                      Calculá tu estadía de 1 a 6 meses
                    </h2>
                  </div>
                </div>

                {/* Toggle visible de moneda ARS / USDT dentro del simulador */}
                <div
                  role="group"
                  aria-label="Moneda del simulador"
                  className="inline-flex self-start lg:self-auto rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-1 text-xs font-extrabold"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleSimulatorCurrency("ARS")}
                    aria-pressed={currency === "ARS"}
                    className={`min-h-[38px] rounded-full px-4 transition-colors cursor-pointer whitespace-nowrap ${
                      currency === "ARS"
                        ? "bg-[var(--brand-primary)] text-white shadow-xs"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    Pesos (ARS)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleSimulatorCurrency("USDT")}
                    aria-pressed={currency === "USDT"}
                    className={`min-h-[38px] rounded-full px-4 transition-colors cursor-pointer whitespace-nowrap ${
                      currency === "USDT"
                        ? "bg-emerald-700 text-white shadow-xs"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    USDT
                  </button>
                </div>
              </div>

              {/* Opciones exclusivas de Media Estadía: 1, 3 y 6 meses */}
              <div
                role="group"
                aria-label="Elegir duración en meses"
                className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-1.5"
              >
                {SIMULATOR_DURATIONS.map((opt) => {
                  const selected = simMonths === opt.months;
                  return (
                    <button
                      key={opt.months}
                      type="button"
                      onClick={() => handleSelectSimulatorDuration(opt.months)}
                      aria-pressed={selected}
                      className={`min-h-[48px] rounded-xl px-4 py-2 text-xs sm:text-sm font-extrabold transition-colors cursor-pointer ${
                        selected
                          ? "bg-emerald-700 text-white shadow-xs"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {opt.label} ({opt.subtitle})
                    </button>
                  );
                })}
              </div>

              {/* Desglose transparente */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4">
                  <span className="block text-[11px] font-bold text-[var(--text-secondary)]">
                    Valor mensual base
                  </span>
                  <span className="mt-0.5 block text-base font-extrabold whitespace-nowrap">
                    {formatMoney(simulation.monthlyBaseAmount, currency)}
                  </span>
                </div>

                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4">
                  <span className="block text-[11px] font-bold text-[var(--text-secondary)]">
                    {simulation.serviceFeeLabel}
                  </span>
                  <span className="mt-0.5 block text-base font-extrabold whitespace-nowrap">
                    {formatMoney(simulation.serviceFeeAmount, currency)}
                  </span>
                </div>

                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4">
                  <span className="block text-[11px] font-bold text-[var(--text-secondary)]">
                    Total estimado ({simulation.months}{" "}
                    {simulation.months === 1 ? "mes" : "meses"})
                  </span>
                  <span className="mt-0.5 block text-base font-extrabold text-[var(--brand-primary)] whitespace-nowrap">
                    {formatMoney(simulation.totalPayable, currency)}
                  </span>
                </div>

                <div className="rounded-2xl border border-emerald-600/30 bg-[var(--badge-consorcio-bg)]/60 p-4">
                  <span className="block text-[11px] font-bold text-[var(--badge-consorcio-text)]">
                    Ahorro est. vs. OTAs (15–18% + dólar tarjeta)
                  </span>
                  <span className="mt-0.5 block text-base font-extrabold text-[var(--badge-consorcio-text)] whitespace-nowrap">
                    {formatMoney(simulation.estimatedSavingsAmount, currency)}
                  </span>
                </div>
              </div>

              <AchievementBanner
                icon="contract"
                tone="emerald"
                title={`Incluye: ${simulation.includedBenefits.join(" + ")}`}
                description={`Ahorrás ${formatMoney(simulation.estimatedSavingsAmount, currency)} frente a plataformas extranjeras con recargos del dólar tarjeta.`}
              />

              {/* Barra compacta de comodidad visual */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                <span className="text-xs font-bold text-[var(--text-secondary)]">
                  Comodidad visual:
                </span>
                <div className="grid grid-cols-2 gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-pressed={theme === "dark"}
                    className="btn-secondary-3d inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold whitespace-nowrap"
                  >
                    {theme === "dark" ? (
                      <>
                        <Sun
                          className="h-3.5 w-3.5 text-amber-400"
                          aria-hidden="true"
                        />
                        <span>Modo claro</span>
                      </>
                    ) : (
                      <>
                        <Moon
                          className="h-3.5 w-3.5 text-indigo-600"
                          aria-hidden="true"
                        />
                        <span>Modo oscuro</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={toggleReadingSize}
                    aria-pressed={readingSize === "comfortable"}
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold whitespace-nowrap ${
                      readingSize === "comfortable"
                        ? "btn-primary-3d"
                        : "btn-secondary-3d"
                    }`}
                  >
                    <Type className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {readingSize === "comfortable"
                        ? "Texto grande ✓"
                        : "Texto grande"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </section>

        {/* 4. PROPUESTA B2B PARA ANFITRIONES (PILOTO FUNDADORES + LINK DIRECTO) */}
        <ScrollReveal stepLabel="03 · Piloto para dueños">
          <section
            aria-labelledby="hosts-section-heading"
            className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 sm:p-8 shadow-[var(--shadow-card)]"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-5">
                <div className="flex items-start gap-3.5">
                  <Icon3D name="building" size="lg" />
                  <div className="space-y-2">
                    <span className="inline-flex items-center rounded-full bg-[var(--badge-consorcio-bg)] border border-[var(--badge-consorcio-border)] px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--badge-consorcio-text)]">
                      Para dueños y administradores ·{" "}
                      {ACTIVE_CORRIDOR_CONFIG.shortName}
                    </span>
                    <h2
                      id="hosts-section-heading"
                      className="text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] leading-snug"
                    >
                      Cerrá tus estadías de 1 a 6 meses sin regalar el 18% ni
                      arriesgar tu edificio.
                    </h2>
                    <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                      <strong>
                        Piloto Fundadores (primeras 10 unidades): 60 días sin
                        comisión.
                      </strong>{" "}
                      Usá I-bita para cobrar tus propios leads de WhatsApp o
                      renovaciones con contrato digital, validación DNI en
                      portería y cobro en ARS o USDT.
                    </p>
                  </div>
                </div>

                <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs font-bold text-[var(--text-primary)]">
                  <li className="flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5">
                    <CheckCircle2
                      className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      Tu propio link de reserva directa para compartir por
                      WhatsApp
                    </span>
                  </li>
                  <li className="flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5">
                    <CheckCircle2
                      className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>Cobros claros en ARS o USDT sin comprobantes falsos</span>
                  </li>
                  <li className="flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5">
                    <CheckCircle2
                      className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      Validación de identidad y aviso ordenado en portería
                    </span>
                  </li>
                </ul>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href="/onboarding/anfitrion"
                    className="btn-primary-3d inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl px-6 text-sm font-extrabold whitespace-nowrap"
                  >
                    <span>Postular mi unidad al piloto (2 min)</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <span className="text-xs font-bold text-[var(--text-secondary)]">
                    Cupo limitado · Primeras 10 unidades en{" "}
                    {ACTIVE_CORRIDOR_CONFIG.shortName}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5 relative aspect-[16/10] rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
                <Image
                  src={HOST_BANNER_URL}
                  alt="Unidad preparada para estadías de 1 a 6 meses con reserva directa en I-bita"
                  fill
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  className="object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent"
                />
                <span className="absolute bottom-3 left-3 rounded-full border border-white/25 bg-slate-950/80 px-3 py-1 text-xs font-extrabold text-white backdrop-blur-md">
                  Piloto Fundadores · 60 días sin comisión
                </span>
              </div>
            </div>
          </section>
        </ScrollReveal>
      </div>
    </div>
  );
}
