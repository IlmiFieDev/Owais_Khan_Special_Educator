import { createSupabaseAdmin } from "@/lib/supabase/admin";

export interface PublicFeedbackItem {
  id: string;
  author: string;
  initials: string;
  rating: number | null;
  message: string;
}

function initialsFromName(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

/**
 * Approved + dual-consent public feedback only.
 * Uses the service-role client on the server — never import into client components.
 */
export async function getPublicFeedback(): Promise<{
  items: PublicFeedbackItem[];
  configured: boolean;
}> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { items: [], configured: false };
  }

  try {
    const admin = createSupabaseAdmin();
    const pageSize = 100;
    const rows: Array<{
      id: string;
      name: string | null;
      rating: number | null;
      message: string | null;
    }> = [];

    for (let from = 0; ; from += pageSize) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const { data, error } = await admin
        .from("feedback")
        .select("id, name, rating, message")
        .eq("status", "approved")
        .eq("publication_consent", true)
        .eq("consent_to_display", true)
        .order("created_at", { ascending: false })
        .range(from, from + pageSize - 1)
        .abortSignal(controller.signal);
      clearTimeout(timeout);

      if (error) {
        console.error("[publicFeedback] query failed:", error.message);
        return { items: [], configured: true };
      }

      const batch = data ?? [];
      rows.push(...batch);
      if (batch.length < pageSize) break;
    }

    const items = rows
      .map((item) => {
        const trimmed = (item.name ?? "").trim().replace(/\s+/g, " ");
        return {
          id: item.id as string,
          author: trimmed.length > 0 ? trimmed : "Anonymous",
          initials: trimmed.length > 0 ? initialsFromName(trimmed) : "A",
          rating:
            typeof item.rating === "number" && item.rating >= 1 && item.rating <= 5
              ? item.rating
              : null,
          message: typeof item.message === "string" ? item.message : "",
        };
      })
      .filter((item) => item.message.length > 0);

    return { items, configured: true };
  } catch (error) {
    console.error("[publicFeedback] unexpected error:", error);
    return { items: [], configured: true };
  }
}
