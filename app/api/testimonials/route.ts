import { NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/**
 * Public feedback showcase endpoint.
 * Only returns feedback that is approved AND has publication consent.
 * Names are anonymised to a single initial. No contact fields are selected.
 * Service-role access stays server-side only.
 */
export async function GET() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.warn(
      "[api/testimonials] Supabase is not configured (missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY)."
    );
    return NextResponse.json(
      { items: [], configured: false },
      { headers: { "Cache-Control": "public, max-age=60" } }
    );
  }

  try {
    const admin = createSupabaseAdmin();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1800);
    const { data, error } = await admin
      .from("feedback")
      .select("id, name, rating, message")
      .eq("status", "approved")
      .eq("publication_consent", true)
      .eq("consent_to_display", true)
      .order("created_at", { ascending: false })
      .limit(24)
      .abortSignal(controller.signal);
    clearTimeout(timeout);

    if (error) {
      console.error("[api/testimonials] feedback query failed:", error.message);
      return NextResponse.json({ items: [], configured: true }, { status: 200 });
    }

    const items = (data ?? [])
      .map((item) => {
        const trimmed = item.name?.trim() ?? "";
        const initial = trimmed ? trimmed.charAt(0).toUpperCase() : null;
        return {
          id: item.id,
          author: initial ? `${initial}.` : "Anonymous",
          initials: initial ?? "A",
          rating:
            typeof item.rating === "number" && item.rating >= 1 && item.rating <= 5
              ? item.rating
              : null,
          message: typeof item.message === "string" ? item.message : "",
        };
      })
      .filter((item) => item.message.length > 0);

    return NextResponse.json(
      { items, configured: true },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=86400",
        },
      }
    );
  } catch (error) {
    console.error("[api/testimonials] unexpected error:", error);
    return NextResponse.json({ items: [], configured: true }, { status: 200 });
  }
}
