import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const appDataBucket = process.env.APP_DATA_BUCKET || "reservation-site-data";

if (!supabaseUrl) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing");
}

if (!serviceRoleKey) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
}

const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

let ensureBucketPromise: Promise<void> | null = null;

async function createBucketIfMissing() {
  const { data, error } = await supabaseAdmin.storage.listBuckets();

  if (error) {
    throw error;
  }

  const exists = (data ?? []).some((bucket) => bucket.name === appDataBucket);

  if (exists) {
    return;
  }

  const { error: createError } = await supabaseAdmin.storage.createBucket(
    appDataBucket,
    {
      public: false,
    }
  );

  if (
    createError &&
    !String(createError.message || "").toLowerCase().includes("already exists")
  ) {
    throw createError;
  }
}

export async function ensureAppDataBucket() {
  if (!ensureBucketPromise) {
    ensureBucketPromise = createBucketIfMissing().catch((error) => {
      ensureBucketPromise = null;
      throw error;
    });
  }

  return ensureBucketPromise;
}

export async function readAppDataJson<T>(objectPath: string) {
  await ensureAppDataBucket();

  const { data, error } = await supabaseAdmin.storage
    .from(appDataBucket)
    .download(objectPath);

  if (error || !data) {
    return null as T | null;
  }

  try {
    const text = await data.text();
    return JSON.parse(text) as T;
  } catch {
    return null as T | null;
  }
}

export async function writeAppDataJson(objectPath: string, value: unknown) {
  await ensureAppDataBucket();

  const payload = Buffer.from(JSON.stringify(value, null, 2), "utf8");
  const { error } = await supabaseAdmin.storage
    .from(appDataBucket)
    .upload(objectPath, payload, {
      upsert: true,
      contentType: "application/json; charset=utf-8",
    });

  if (error) {
    throw error;
  }
}

export async function removeAppDataObject(objectPath: string) {
  await ensureAppDataBucket();

  const { error } = await supabaseAdmin.storage
    .from(appDataBucket)
    .remove([objectPath]);

  if (error && !String(error.message || "").toLowerCase().includes("not found")) {
    throw error;
  }
}
