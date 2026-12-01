import Decimal from "decimal.js";

Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export type ServiceFeeModel = "PERCENTAGE" | "FLAT_PER_CONTRACT";

export type MidTermDurationMonths = 1 | 3 | 6;

export const PRICING_CONFIG = {
  serviceFeeModel: "PERCENTAGE" as ServiceFeeModel,
  serviceFeePct: 6,
  flatContractFeeArs: 85_000,
  flatContractFeeUsdt: 70,
  otaComparisonPct: 18,
  arsPerUsdtRate: 1200,
  includedBenefits: [
    "Contrato digital",
    "Validación DNI en portería",
    "Cobro seguro",
  ] as const,
} as const;

export interface SimulateMidTermStayInput {
  months: MidTermDurationMonths;
  currency: "ARS" | "USDT";
  monthlyRateArs: number;
  monthlyRateUsdt: number;
}

export interface MidTermSimulationResult {
  months: MidTermDurationMonths;
  nights: number;
  currency: "ARS" | "USDT";
  monthlyBaseAmount: number;
  accommodationSubtotal: number;
  serviceFeeLabel: string;
  serviceFeeAmount: number;
  totalPayable: number;
  estimatedOtaTotal: number;
  estimatedSavingsAmount: number;
  estimatedSavingsPct: number;
  includedBenefits: readonly string[];
}

export function simulateMidTermStay(
  input: SimulateMidTermStayInput
): MidTermSimulationResult {
  const nights = input.months * 30;
  const monthlyDec = new Decimal(
    input.currency === "ARS" ? input.monthlyRateArs : input.monthlyRateUsdt
  ).toDecimalPlaces(2);

  const subtotalDec = monthlyDec.mul(input.months).toDecimalPlaces(2);

  let serviceFeeDec: Decimal;
  let serviceFeeLabel: string;

  if (PRICING_CONFIG.serviceFeeModel === "FLAT_PER_CONTRACT") {
    const flatFee =
      input.currency === "ARS"
        ? PRICING_CONFIG.flatContractFeeArs
        : PRICING_CONFIG.flatContractFeeUsdt;
    serviceFeeDec = new Decimal(flatFee).toDecimalPlaces(2);
    serviceFeeLabel = "Tarifa fija por contrato y validación";
  } else {
    serviceFeeDec = subtotalDec
      .mul(PRICING_CONFIG.serviceFeePct)
      .div(100)
      .toDecimalPlaces(2);
    serviceFeeLabel = `Servicio I-bita (${PRICING_CONFIG.serviceFeePct}%)`;
  }

  const totalPayableDec = subtotalDec.plus(serviceFeeDec).toDecimalPlaces(2);
  const otaMultiplier = new Decimal(1).plus(
    new Decimal(PRICING_CONFIG.otaComparisonPct).div(100)
  );
  const estimatedOtaDec = subtotalDec.mul(otaMultiplier).toDecimalPlaces(2);
  const savingsDec = Decimal.max(
    0,
    estimatedOtaDec.minus(totalPayableDec)
  ).toDecimalPlaces(2);
  const savingsPctDec = estimatedOtaDec.gt(0)
    ? savingsDec.mul(100).div(estimatedOtaDec).toDecimalPlaces(1)
    : new Decimal(0);

  return {
    months: input.months,
    nights,
    currency: input.currency,
    monthlyBaseAmount: monthlyDec.toNumber(),
    accommodationSubtotal: subtotalDec.toNumber(),
    serviceFeeLabel,
    serviceFeeAmount: serviceFeeDec.toNumber(),
    totalPayable: totalPayableDec.toNumber(),
    estimatedOtaTotal: estimatedOtaDec.toNumber(),
    estimatedSavingsAmount: savingsDec.toNumber(),
    estimatedSavingsPct: savingsPctDec.toNumber(),
    includedBenefits: PRICING_CONFIG.includedBenefits,
  };
}
