import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { TrackAnalyticsEventSchema } from "@/lib/analytics/events";
import { ACTIVE_CORRIDOR } from "@/config/corridor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const rawBody = await request.json();
    const parsed = TrackAnalyticsEventSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const admin = createSupabaseAdminClient();
    const { error } = await admin.from("analytics_events").insert({
      event_name: parsed.data.eventName,
      corridor: parsed.data.corridor ?? ACTIVE_CORRIDOR,
      property_id: parsed.data.propertyId ?? null,
      currency: parsed.data.currency ?? null,
      metadata: parsed.data.metadata ?? {},
    });

    if (error) {
      return NextResponse.json({ ok: false }, { status: 200 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
