import { z } from "zod";

export const ANALYTICS_EVENT_NAMES = [
  "host_onboarding_started",
  "host_property_submitted",
  "simulator_currency_toggled",
  "direct_link_shared",
  "reservation_intent_started",
  "whatsapp_contact_clicked",
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENT_NAMES)[number];

export const TrackAnalyticsEventSchema = z.object({
  eventName: z.enum(ANALYTICS_EVENT_NAMES),
  corridor: z.string().trim().max(40).optional().nullable(),
  propertyId: z.string().uuid().optional().nullable(),
  currency: z.enum(["ARS", "USDT"]).optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional().default({}),
});

export type TrackAnalyticsEventPayload = z.input<
  typeof TrackAnalyticsEventSchema
>;
