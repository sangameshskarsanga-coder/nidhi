"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Mic, MicOff, Settings, History, Download,
  Copy, Check, Zap, Clock, Key, LogOut, User, Plus
} from "lucide-react";
import { createClient } from "@/lib/supabase";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type HistoryItem = {
  id: string;
  text: string;
  duration: string;
  timestamp: number;
};

type TabType = "home" | "history" | "settings";

type UserSettings = {
  groq_api_key: string;
  openrouter_api_key: string;
  hotkey: string;
  enable_cleanup: boolean;
  custom_vocabulary: string[];
};

const DEFAULT_SETTINGS: UserSettings = {
  groq_api_key: "",
  openrouter_api_key: "",
  hotkey: "f9",
  enable_cleanup: false,
  custom_vocabulary: [],
};

function timeAgo(ts: number) {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function loadHistory(): HistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem("nf_history") || "[]");
  } catch {
    return [];
  }
}

export default function Dashboard() {
  const router = useRouter();
  const [tab, setTab] = useState<TabType>("home");
  const [status, setStatus] = useState<"idle" | "listening" | "transcribing">("idle");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState("");
  const [userId, setUserId] = useState("");
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [vocabInput, setVocabInput] = useState("");
  const [saveStatus, setSaveStatus] = useState<"" | "saving" | "saved" | "error">("");
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  // Load user + settings from Supabase
  useEffect(() => {
    async function init() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }

      setUserEmail(user.email ?? "");
      setUserId(user.id);

      // Load settings from Supabase
      const { data, error } = await supabase
        .from("user_settings")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (data && !error) {
        setSettings({
          groq_api_key: data.groq_api_key ?? "",
          openrouter_api_key: data.openrouter_api_key ?? "",
          hotkey: data.hotkey ?? "f9",
          enable_cleanup: data.enable_cleanup ?? false,
          custom_vocabulary: data.custom_vocabulary ?? [],
        });
      }
      setSettingsLoading(false);
    }
    init();
    setHistory(loadHistory());

    // PWA install prompt listener
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    setIsInstalled(window.matchMedia("(display-mode: standalone)").matches);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, [router]);

  // Poll local Python API
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch("http://localhost:8000/status", {
          signal: AbortSignal.timeout(800),
        });
        const data = await res.json();
        setStatus(data.status);
        if (data.latest) {
          setHistory((prev) => {
            const exists = prev.find((h) => h.id === data.latest.id);
            if (exists) return prev;
            const updated = [data.latest, ...prev].slice(0, 100);
            localStorage.setItem("nf_history", JSON.stringify(updated));
            return updated;
          });
        }
      } catch {
        setStatus("idle");
      }
    }, 1500);
    return () => clearInterval(interval);
  }, []);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  async function copyText(id: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 1500);
  }

  async function saveSettings() {
    setSaveStatus("saving");
    const supabase = createClient();

    const { error } = await supabase
      .from("user_settings")
      .upsert({
        user_id: userId,
        groq_api_key: settings.groq_api_key,
        openrouter_api_key: settings.openrouter_api_key,
        hotkey: settings.hotkey,
        enable_cleanup: settings.enable_cleanup,
        custom_vocabulary: settings.custom_vocabulary,
      }, { onConflict: "user_id" });

    if (error) {
      setSaveStatus("error");
    } else {
      setSaveStatus("saved");
    }
    setTimeout(() => setSaveStatus(""), 2500);
  }

  function addVocabWord() {
    const word = vocabInput.trim();
    if (!word || settings.custom_vocabulary.includes(word)) return;
    setSettings({
      ...settings,
      custom_vocabulary: [...settings.custom_vocabulary, word],
    });
    setVocabInput("");
  }

  function removeVocabWord(word: string) {
    setSettings({
      ...settings,
      custom_vocabulary: settings.custom_vocabulary.filter((w) => w !== word),
    });
  }

  function clearHistory() {
    localStorage.removeItem("nf_history");
    setHistory([]);
  }

  const todayCount = history.filter((h) => Date.now() - h.timestamp < 86400000).length;
  const avgSpeed = history.length
    ? (history.reduce((sum, h) => sum + parseFloat(h.duration || "0"), 0) / history.length).toFixed(2) + "s"
    : "—";
  const wordCount = history.reduce((sum, h) => sum + h.text.split(" ").length, 0);
  const isListening = status === "listening";

  const statusColor = {
    idle: "bg-slate-600",
    listening: "bg-green-500",
    transcribing: "bg-yellow-500",
  }[status];

  const saveLabel = {
    "": "Save settings",
    saving: "Saving...",
    saved: "Saved ✓",
    error: "Error — try again",
  }[saveStatus];

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white flex flex-col max-w-2xl mx-auto w-full">
      {/* Header */}
      <header className="flex items-center justify-between px-5 py-4 border-b border-white/8">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center">
            <Mic className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="font-semibold text-sm">Nidhi Flow</span>
        </Link>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <div className={`w-2 h-2 rounded-full ${statusColor}`} />
            <span className="text-xs text-slate-400 hidden sm:block">
              {{ idle: "App not running", listening: "Listening...", transcribing: "Transcribing..." }[status]}
            </span>
          </div>
          <button onClick={handleSignOut} className="p-1.5 text-slate-500 hover:text-slate-300 transition-colors" title="Sign out">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 px-4 py-5 overflow-y-auto">

        {/* HOME */}
        {tab === "home" && (
          <div className="space-y-4">

            {/* PWA install banner — mobile only, not yet installed */}
            {installPrompt && !isInstalled && (
              <button
                onClick={async () => {
                  await installPrompt.prompt();
                  const { outcome } = await installPrompt.userChoice;
                  if (outcome === "accepted") { setInstallPrompt(null); setIsInstalled(true); }
                }}
                className="w-full flex items-center gap-3 bg-indigo-950/60 border border-indigo-700/50 rounded-2xl p-4 text-left hover:bg-indigo-950/80 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center flex-shrink-0">
                  <Plus className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-white">Add to Home Screen</p>
                  <p className="text-xs text-indigo-300">Install Nidhi Flow as an app on your phone</p>
                </div>
              </button>
            )}

            <div className="bg-[#111118] border border-white/8 rounded-2xl p-6 text-center">
              <div className={`w-16 h-16 rounded-full ${statusColor} mx-auto mb-4 flex items-center justify-center ${isListening ? "pulse-ring" : ""}`}>
                {isListening ? <Mic className="w-7 h-7 text-white" /> : <MicOff className="w-7 h-7 text-white" />}
              </div>
              <h2 className="font-semibold text-lg mb-1">
                {status === "idle" ? "Start the desktop app" : status === "listening" ? "Listening" : "Transcribing"}
              </h2>
              <p className="text-sm text-slate-500 mb-4">
                {status === "idle"
                  ? "Run main.py on your PC, then hold your hotkey anywhere to dictate"
                  : `Hold ${settings.hotkey.toUpperCase()} anywhere on your PC and speak`}
              </p>

              {isListening && (
                <div className="flex items-center justify-center gap-1 h-8 mb-4">
                  {[...Array(6)].map((_, i) => (
                    <div key={i} className="w-1.5 bg-indigo-400 rounded-full wave-bar" style={{ animationDelay: `${i * 0.1}s` }} />
                  ))}
                </div>
              )}

              <div className="inline-flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-sm text-slate-400">
                <Zap className="w-3.5 h-3.5 text-indigo-400" />
                Hotkey: <span className="text-white font-mono font-medium uppercase">{settings.hotkey}</span>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Today", value: String(todayCount), sub: "clips" },
                { label: "Avg speed", value: avgSpeed, sub: "per clip" },
                { label: "Words", value: String(wordCount), sub: "total" },
              ].map(({ label, value, sub }) => (
                <div key={label} className="bg-[#111118] border border-white/8 rounded-xl p-4 text-center">
                  <p className="text-xs text-slate-500 mb-1">{label}</p>
                  <p className="text-xl font-bold">{value}</p>
                  <p className="text-xs text-slate-600">{sub}</p>
                </div>
              ))}
            </div>

            {/* Recent */}
            {history.length > 0 ? (
              <div className="bg-[#111118] border border-white/8 rounded-2xl p-5">
                <h3 className="text-sm font-semibold text-slate-300 mb-3">Recent</h3>
                <div className="space-y-2">
                  {history.slice(0, 5).map((item) => (
                    <div key={item.id} className="flex items-center gap-3 group">
                      <div className="flex-1 bg-white/5 rounded-lg px-3 py-2.5 min-w-0">
                        <p className="text-sm text-slate-200 truncate">{item.text}</p>
                        <div className="flex gap-3 mt-1">
                          <span className="text-xs text-slate-600 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {timeAgo(item.timestamp)}
                          </span>
                          {item.duration && (
                            <span className="text-xs text-slate-600 flex items-center gap-1">
                              <Zap className="w-3 h-3" /> {item.duration}s
                            </span>
                          )}
                        </div>
                      </div>
                      <button onClick={() => copyText(item.id, item.text)} className="p-2 text-slate-600 hover:text-slate-300 transition-colors opacity-0 group-hover:opacity-100 flex-shrink-0">
                        {copied === item.id ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-[#111118] border border-white/8 rounded-2xl p-8 text-center">
                <Mic className="w-8 h-8 text-slate-700 mx-auto mb-3" />
                <p className="text-sm text-slate-500">No transcriptions yet</p>
                <p className="text-xs text-slate-600 mt-1">Start the desktop app and speak to see history here</p>
              </div>
            )}
          </div>
        )}

        {/* HISTORY */}
        {tab === "history" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-lg font-bold">Voice History</h2>
              {history.length > 0 && (
                <button onClick={clearHistory} className="text-xs text-red-500 hover:text-red-400 transition-colors">
                  Clear all
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div className="bg-[#111118] border border-white/8 rounded-2xl p-12 text-center">
                <History className="w-8 h-8 text-slate-700 mx-auto mb-3" />
                <p className="text-sm text-slate-500">No history yet</p>
                <p className="text-xs text-slate-600 mt-1">Stored only on this device</p>
              </div>
            ) : (
              history.map((item) => (
                <div key={item.id} className="bg-[#111118] border border-white/8 rounded-xl p-4 flex items-start gap-3 group">
                  <div className="w-8 h-8 rounded-lg bg-indigo-950 border border-indigo-800/30 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Mic className="w-3.5 h-3.5 text-indigo-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-200 mb-1">{item.text}</p>
                    <div className="flex gap-3">
                      <span className="text-xs text-slate-600">{timeAgo(item.timestamp)}</span>
                      {item.duration && <span className="text-xs text-slate-600">{item.duration}s</span>}
                    </div>
                  </div>
                  <button onClick={() => copyText(item.id, item.text)} className="p-1.5 text-slate-600 hover:text-slate-300 transition-colors opacity-0 group-hover:opacity-100 flex-shrink-0">
                    {copied === item.id ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* SETTINGS */}
        {tab === "settings" && (
          <div className="space-y-4">
            {/* User info */}
            <div className="bg-[#111118] border border-white/8 rounded-2xl p-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-indigo-900 border border-indigo-700 flex items-center justify-center">
                  <User className="w-5 h-5 text-indigo-400" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">{userEmail}</p>
                  <p className="text-xs text-slate-500">Settings synced across devices</p>
                </div>
              </div>
            </div>

            {settingsLoading ? (
              <div className="bg-[#111118] border border-white/8 rounded-2xl p-8 text-center">
                <p className="text-sm text-slate-500">Loading settings...</p>
              </div>
            ) : (
              <>
                {/* API Keys */}
                <div className="bg-[#111118] border border-white/8 rounded-2xl p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <Key className="w-4 h-4 text-indigo-400" />
                    <h3 className="font-semibold text-slate-200">API Keys</h3>
                    <span className="text-xs text-slate-600 ml-auto">Saved to your account</span>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm text-slate-400 mb-1.5">Groq API Key</label>
                      <input
                        type="password"
                        value={settings.groq_api_key}
                        onChange={(e) => setSettings({ ...settings, groq_api_key: e.target.value })}
                        placeholder="gsk_..."
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-indigo-500 transition-colors"
                      />
                      <p className="text-xs text-slate-600 mt-1">Free at console.groq.com</p>
                    </div>
                    <div>
                      <label className="block text-sm text-slate-400 mb-1.5">
                        OpenRouter API Key <span className="text-slate-600">(optional — for AI cleanup)</span>
                      </label>
                      <input
                        type="password"
                        value={settings.openrouter_api_key}
                        onChange={(e) => setSettings({ ...settings, openrouter_api_key: e.target.value })}
                        placeholder="sk-or-v1-..."
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-indigo-500 transition-colors"
                      />
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => setSettings({ ...settings, enable_cleanup: !settings.enable_cleanup })}
                        className={`relative w-10 h-5 rounded-full transition-colors flex-shrink-0 ${settings.enable_cleanup ? "bg-indigo-600" : "bg-white/10"}`}
                      >
                        <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${settings.enable_cleanup ? "translate-x-5" : "translate-x-0.5"}`} />
                      </button>
                      <span className="text-sm text-slate-400">AI cleanup (punctuation + removes filler words)</span>
                    </div>
                  </div>
                </div>

                {/* Hotkey */}
                <div className="bg-[#111118] border border-white/8 rounded-2xl p-5">
                  <h3 className="font-semibold text-slate-200 mb-3">Hotkey</h3>
                  <div className="grid grid-cols-4 gap-2">
                    {["f9", "f10", "f12", "alt_r"].map((key) => (
                      <button
                        key={key}
                        onClick={() => setSettings({ ...settings, hotkey: key })}
                        className={`py-2.5 rounded-lg text-sm font-mono font-medium border transition-colors ${
                          settings.hotkey === key
                            ? "bg-indigo-600 border-indigo-500 text-white"
                            : "bg-white/5 border-white/10 text-slate-400 hover:border-white/20"
                        }`}
                      >
                        {key.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Vocabulary */}
                <div className="bg-[#111118] border border-white/8 rounded-2xl p-5">
                  <h3 className="font-semibold text-slate-200 mb-1">Custom Vocabulary</h3>
                  <p className="text-xs text-slate-500 mb-3">Words Whisper should recognise accurately — names, brands, jargon</p>
                  <div className="flex gap-2 mb-3">
                    <input
                      type="text"
                      value={vocabInput}
                      onChange={(e) => setVocabInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && addVocabWord()}
                      placeholder="e.g. Sangamesh, Sylonow"
                      className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                    <button
                      onClick={addVocabWord}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-medium transition-colors"
                    >
                      Add
                    </button>
                  </div>
                  {settings.custom_vocabulary.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {settings.custom_vocabulary.map((word) => (
                        <span key={word} className="flex items-center gap-1.5 bg-white/8 border border-white/10 rounded-full px-3 py-1 text-xs text-slate-300">
                          {word}
                          <button onClick={() => removeVocabWord(word)} className="text-slate-500 hover:text-red-400 transition-colors">×</button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Save */}
                <button
                  onClick={saveSettings}
                  disabled={saveStatus === "saving"}
                  className={`w-full py-3 rounded-xl font-semibold text-sm transition-colors ${
                    saveStatus === "saved"
                      ? "bg-green-700 text-white"
                      : saveStatus === "error"
                      ? "bg-red-800 text-white"
                      : "bg-indigo-600 hover:bg-indigo-500 text-white"
                  } disabled:opacity-60`}
                >
                  {saveLabel}
                </button>

                {/* Download */}
                <div className="bg-[#111118] border border-white/8 rounded-2xl p-5">
                  <h3 className="font-semibold text-slate-200 mb-2">Desktop App</h3>
                  <p className="text-sm text-slate-500 mb-1">Run on your PC. Reads your API keys from config.json.</p>
                  <p className="text-xs text-slate-600 mb-4">Requires Python 3.9+ · Windows</p>
                  <a
                    href="/api/download"
                    className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 transition-colors px-4 py-3 rounded-xl text-sm font-semibold w-full justify-center mb-3"
                  >
                    <Download className="w-4 h-4" /> Download nidhi-flow.zip
                  </a>
                  <div className="bg-black/30 rounded-lg p-3 text-xs text-slate-500 space-y-1">
                    <p>1. Unzip the folder</p>
                    <p>2. Double-click <span className="text-slate-300 font-mono">setup.bat</span></p>
                    <p>3. Double-click <span className="text-slate-300 font-mono">start.bat</span></p>
                  </div>
                </div>
              </>
            )}

            <button
              onClick={handleSignOut}
              className="w-full bg-white/5 hover:bg-red-950/30 border border-white/8 hover:border-red-800/30 transition-colors py-3 rounded-xl text-sm text-slate-400 hover:text-red-400 font-medium"
            >
              Sign out
            </button>
          </div>
        )}
      </main>

      {/* Bottom nav */}
      <nav className="border-t border-white/8 px-4 py-3 flex justify-around">
        {[
          { id: "home" as TabType, icon: Mic, label: "Home" },
          { id: "history" as TabType, icon: History, label: "History" },
          { id: "settings" as TabType, icon: Settings, label: "Settings" },
        ].map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex flex-col items-center gap-1 px-8 py-1 transition-colors ${
              tab === id ? "text-indigo-400" : "text-slate-600 hover:text-slate-400"
            }`}
          >
            <Icon className="w-5 h-5" />
            <span className="text-xs">{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
