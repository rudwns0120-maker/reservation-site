import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  DEFAULT_SITE_CONFIG,
  normalizeSiteConfig,
  type SiteConfigData,
} from "@/lib/site-config";
import { readAppDataJson, writeAppDataJson } from "@/lib/supabase-app-data";

const SITE_CONFIG_OBJECT_PATH = "site-config.json";
const LEGACY_SITE_CONFIG_PATH = path.join(process.cwd(), "data", "site-config.json");

async function readLegacySiteConfig() {
  try {
    const raw = await readFile(LEGACY_SITE_CONFIG_PATH, "utf8");
    return normalizeSiteConfig(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function readSiteConfig() {
  const stored = await readAppDataJson<Partial<SiteConfigData>>(
    SITE_CONFIG_OBJECT_PATH
  );

  if (stored) {
    return normalizeSiteConfig(stored);
  }

  const legacy = await readLegacySiteConfig();

  if (legacy) {
    await writeAppDataJson(SITE_CONFIG_OBJECT_PATH, legacy);
    return legacy;
  }

  const fallback = normalizeSiteConfig(DEFAULT_SITE_CONFIG);
  await writeAppDataJson(SITE_CONFIG_OBJECT_PATH, fallback);
  return fallback;
}

export async function writeSiteConfig(input: unknown) {
  const normalized = normalizeSiteConfig(
    (input ?? DEFAULT_SITE_CONFIG) as Partial<typeof DEFAULT_SITE_CONFIG>
  );

  await writeAppDataJson(SITE_CONFIG_OBJECT_PATH, normalized);
  return normalized;
}

export async function ensureSiteConfigFile() {
  const config = await readSiteConfig();
  await writeAppDataJson(SITE_CONFIG_OBJECT_PATH, config);
  return config;
}
