import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import JSZip from "jszip";

// Hosted installer in Supabase Storage (public bucket: releases)
const INSTALLER_URL = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/releases/NidhiFlow-Setup.exe`;

export async function GET() {
  const cookieStore = await cookies();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll(); },
        setAll() {},
      },
    }
  );

  // Must be logged in
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Load user's saved settings from Supabase
  const { data: settings } = await supabase
    .from("user_settings")
    .select("groq_api_key, openrouter_api_key, hotkey, enable_cleanup, custom_vocabulary")
    .eq("user_id", user.id)
    .single();

  const groqKey       = settings?.groq_api_key        || "";
  const openrouterKey = settings?.openrouter_api_key  || "";
  const hotkey        = settings?.hotkey               || "f9";
  const enableCleanup = settings?.enable_cleanup      ?? false;
  const customVocab   = settings?.custom_vocabulary   ?? [];

  // Fetch the installer from Supabase Storage
  let installerBytes: ArrayBuffer;
  try {
    const res = await fetch(INSTALLER_URL);
    if (!res.ok) throw new Error(`Storage fetch failed: ${res.status}`);
    installerBytes = await res.arrayBuffer();
  } catch (err) {
    console.error("Failed to fetch installer from storage:", err);
    return NextResponse.json(
      { error: "App binary not available yet. Please contact support." },
      { status: 503 }
    );
  }

  // config.json — pre-filled with user's own API keys
  const configJson = JSON.stringify({
    groq_api_key:          groqKey,
    openrouter_api_key:    openrouterKey,
    hotkey,
    enable_cleanup:        enableCleanup,
    cleanup_model:         "meta-llama/llama-3.3-70b-instruct:free",
    min_words_for_cleanup: 5,
    custom_vocabulary:     customVocab,
  }, null, 2);

  // README.txt
  const hotkeyDisplay = hotkey.toUpperCase();
  const readme = `NIDHI FLOW — Voice Dictation
==============================

INSTALL STEPS:
  1. Run NidhiFlow-Setup.exe — follow the wizard (accepts license, creates shortcuts)
  2. When setup finishes, DO NOT launch yet — close the wizard
  3. Copy config.json (this file) into the install folder:
       C:\\Program Files\\Nidhi Flow\\
     (or wherever you chose during install)
  4. Launch Nidhi Flow from your Desktop shortcut

HOW TO USE:
  Hold ${hotkeyDisplay} anywhere on your PC → speak → release
  Your words appear wherever your cursor is

CHANGE SETTINGS:
  Log in at your Nidhi Flow dashboard
  Go to Settings → update hotkey or API keys → Save
  Re-download to get a fresh config.json, copy it to the install folder

SUPPORT:
  https://nidhiflow.netlify.app
`;

  // Build zip — installer + personalized config + readme
  const zip = new JSZip();
  zip.file("NidhiFlow-Setup.exe", installerBytes);
  zip.file("config.json",         configJson);
  zip.file("README.txt",          readme);

  const zipBase64 = await zip.generateAsync({ type: "base64" });
  const binary    = atob(zipBase64);
  const bytes     = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "application/zip" });

  return new NextResponse(blob, {
    headers: {
      "Content-Type":        "application/zip",
      "Content-Disposition": 'attachment; filename="nidhi-flow.zip"',
    },
  });
}
