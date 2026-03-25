import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  readAppDataJson,
  removeAppDataObject,
  writeAppDataJson,
} from "@/lib/supabase-app-data";

type AdminAccountMetaRow = {
  id: string;
  organization: string;
};

const ADMIN_ACCOUNT_META_OBJECT_PATH = "admin-account-meta.json";
const LEGACY_ADMIN_ACCOUNT_META_PATH = path.join(
  process.cwd(),
  "data",
  "admin-account-meta.json"
);

async function normalizeRows(input: unknown) {
  if (!Array.isArray(input)) {
    return [] as AdminAccountMetaRow[];
  }

  return input
    .map((row) => ({
      id: String((row as { id?: string }).id || "").trim(),
      organization: String(
        (row as { organization?: string }).organization || ""
      ).trim(),
    }))
    .filter((row) => row.id);
}

async function readLegacyAdminAccountMetaRows() {
  try {
    const raw = await readFile(LEGACY_ADMIN_ACCOUNT_META_PATH, "utf8");
    return normalizeRows(JSON.parse(raw));
  } catch {
    return [] as AdminAccountMetaRow[];
  }
}

async function readAdminAccountMetaRows() {
  const stored = await readAppDataJson<unknown[]>(ADMIN_ACCOUNT_META_OBJECT_PATH);

  if (stored) {
    return normalizeRows(stored);
  }

  const legacyRows = await readLegacyAdminAccountMetaRows();

  if (legacyRows.length > 0) {
    await writeAppDataJson(ADMIN_ACCOUNT_META_OBJECT_PATH, legacyRows);
    return legacyRows;
  }

  return [] as AdminAccountMetaRow[];
}

async function writeAdminAccountMetaRows(rows: AdminAccountMetaRow[]) {
  if (rows.length === 0) {
    await removeAppDataObject(ADMIN_ACCOUNT_META_OBJECT_PATH);
    return;
  }

  await writeAppDataJson(ADMIN_ACCOUNT_META_OBJECT_PATH, rows);
}

export async function getAdminOrganizationMap() {
  const rows = await readAdminAccountMetaRows();
  return new Map(rows.map((row) => [row.id, row.organization]));
}

export async function setAdminOrganization(id: string, organization: string) {
  const targetId = String(id || "").trim();

  if (!targetId) {
    return;
  }

  const rows = await readAdminAccountMetaRows();
  const nextRows = rows.filter((row) => row.id !== targetId);
  nextRows.push({
    id: targetId,
    organization: String(organization || "").trim(),
  });
  await writeAdminAccountMetaRows(nextRows);
}

export async function removeAdminOrganization(id: string) {
  const targetId = String(id || "").trim();

  if (!targetId) {
    return;
  }

  const rows = await readAdminAccountMetaRows();
  const nextRows = rows.filter((row) => row.id !== targetId);
  await writeAdminAccountMetaRows(nextRows);
}
