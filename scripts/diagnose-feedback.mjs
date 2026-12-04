import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const raw = readFileSync(".env.local", "utf8");
  const env = {};
  for (const line of raw.split(/\r?\n/)) {
    if (!line || line.trim().startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }
  return env;
}

const env = loadEnvLocal();
const url = env.NEXT_PUBLIC_SUPABASE_URL || "";
const anon = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const service = env.SUPABASE_SERVICE_ROLE_KEY || "";

console.log(
  JSON.stringify(
    {
      urlHost: url ? new URL(url).host : null,
      anonKeyLen: anon.length,
      serviceRoleKeyLen: service.length,
      serviceRolePresent: service.length > 0,
    },
    null,
    2
  )
);

if (!url) {
  console.log(JSON.stringify({ error: "Missing NEXT_PUBLIC_SUPABASE_URL" }));
  process.exit(1);
}

if (!service) {
  console.log(
    JSON.stringify({
      feedback_table_service: {
        skipped: true,
        reason: "SUPABASE_SERVICE_ROLE_KEY is empty in .env.local",
      },
    }, null, 2)
  );
  process.exit(0);
}

const admin = createClient(url, service, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: rows, error, count } = await admin
  .from("feedback")
  .select("id,name,status,publication_consent,consent_to_display,moderation_status", {
    count: "exact",
  });

if (error) {
  console.log(JSON.stringify({ error: error.message }, null, 2));
  process.exit(1);
}

const all = rows || [];
const eligible = all.filter(
  (r) =>
    r.status === "approved" &&
    r.publication_consent === true &&
    r.consent_to_display === true
);
const excluded = all
  .filter(
    (r) =>
      !(
        r.status === "approved" &&
        r.publication_consent === true &&
        r.consent_to_display === true
      )
  )
  .map((r) => ({
    id: r.id,
    name: r.name,
    status: r.status,
    publication_consent: r.publication_consent,
    consent_to_display: r.consent_to_display,
    moderation_status: r.moderation_status,
    reasons: [
      r.status !== "approved" ? `status=${r.status}` : null,
      r.publication_consent !== true ? "publication_consent=false" : null,
      r.consent_to_display !== true ? "consent_to_display=false" : null,
    ].filter(Boolean),
  }));

const { count: viewCount, error: viewError } = await admin
  .from("public_feedback")
  .select("*", { count: "exact", head: true });

console.log(
  JSON.stringify(
    {
      feedback_total: count ?? all.length,
      public_feedback_view_count: viewError ? null : viewCount,
      public_feedback_view_error: viewError?.message || null,
      eligible_for_showcase: eligible.length,
      excluded_count: excluded.length,
      excluded,
    },
    null,
    2
  )
);
