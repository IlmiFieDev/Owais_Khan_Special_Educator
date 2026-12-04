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

if (!url || !anon) {
  console.log(JSON.stringify({ error: "Missing URL or anon key" }));
  process.exit(1);
}

const anonClient = createClient(url, anon, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const checks = {};

{
  const { data, error, count } = await anonClient
    .from("public_feedback")
    .select("*", { count: "exact" });
  checks.public_feedback_anon = {
    ok: !error,
    count: count ?? data?.length ?? null,
    error: error?.message || null,
    sampleKeys: data?.[0] ? Object.keys(data[0]) : [],
  };
}

{
  const { data, error, count } = await anonClient
    .from("feedback")
    .select("id,status,publication_consent,consent_to_display", { count: "exact" })
    .limit(5);
  checks.feedback_table_anon = {
    ok: !error,
    count: count ?? null,
    rows: data?.length ?? 0,
    error: error?.message || null,
  };
}

if (service) {
  const admin = createClient(url, service, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: all, error: allErr, count: allCount } = await admin
    .from("feedback")
    .select("id,status,publication_consent,consent_to_display,moderation_status", {
      count: "exact",
    });

  const rows = all || [];
  const eligible = rows.filter(
    (r) =>
      r.status === "approved" &&
      r.publication_consent === true &&
      r.consent_to_display === true
  );

  const byStatus = rows.reduce((acc, r) => {
    const key = String(r.status ?? "null");
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const consented = rows.filter(
    (r) => r.publication_consent === true || r.consent_to_display === true
  ).length;

  checks.feedback_table_service = {
    ok: !allErr,
    total: allCount ?? rows.length,
    error: allErr?.message || null,
    byStatus,
    consentedTrue: consented,
    eligiblePublic: eligible.length,
  };

  const { data: viewData, error: viewErr, count: viewCount } = await admin
    .from("public_feedback")
    .select("*", { count: "exact" });
  checks.public_feedback_service = {
    ok: !viewErr,
    count: viewCount ?? viewData?.length ?? null,
    error: viewErr?.message || null,
  };
} else {
  checks.feedback_table_service = {
    skipped: true,
    reason: "SUPABASE_SERVICE_ROLE_KEY is empty in .env.local",
  };
}

console.log(JSON.stringify(checks, null, 2));
