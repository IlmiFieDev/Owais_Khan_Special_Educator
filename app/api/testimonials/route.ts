import { NextResponse } from "next/server";
import { getPublicFeedback } from "@/lib/publicFeedback";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Public feedback showcase endpoint.
 * Only returns feedback that is approved AND has publication consent.
 * Service-role access stays server-side only.
 * Responses are not cached so newly approved feedback appears on the next visit.
 */
export async function GET() {
  const { items, configured } = await getPublicFeedback();

  if (!configured) {
    console.warn(
      "[api/testimonials] Supabase is not configured (missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY)."
    );
  }

  return NextResponse.json(
    { items, configured },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
