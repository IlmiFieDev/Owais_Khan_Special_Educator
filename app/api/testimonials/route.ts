import { NextResponse } from "next/server";
import { getPublicFeedback } from "@/lib/publicFeedback";

export const runtime = "nodejs";

/**
 * Public feedback showcase endpoint.
 * Only returns feedback that is approved AND has publication consent.
 * Service-role access stays server-side only.
 */
export async function GET() {
  const { items, configured } = await getPublicFeedback(24);

  if (!configured) {
    console.warn(
      "[api/testimonials] Supabase is not configured (missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY)."
    );
  }

  return NextResponse.json(
    { items, configured },
    {
      headers: {
        "Cache-Control": configured
          ? "public, s-maxage=300, stale-while-revalidate=86400"
          : "public, max-age=60",
      },
    }
  );
}
