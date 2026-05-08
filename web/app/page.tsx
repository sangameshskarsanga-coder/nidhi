"use client";
import Link from "next/link";
import { Mic, Zap, Key, History, Download, ArrowRight } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white">
      {/* Nav */}
      <nav className="flex items-center justify-between px-6 py-5 max-w-6xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
            <Mic className="w-4 h-4 text-white" />
          </div>
          <span className="font-semibold text-lg tracking-tight">Nidhi Flow</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/login" className="text-sm text-slate-400 hover:text-white transition-colors px-4 py-2">
            Sign in
          </Link>
          <Link href="/login" className="text-sm bg-indigo-600 hover:bg-indigo-500 transition-colors px-4 py-2 rounded-lg font-medium">
            Get started free
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-4xl mx-auto px-6 pt-24 pb-20 text-center">
        <div className="inline-flex items-center gap-2 bg-indigo-950/60 border border-indigo-800/40 rounded-full px-4 py-1.5 text-sm text-indigo-300 mb-8">
          <Zap className="w-3.5 h-3.5" />
          Powered by Groq Whisper — fastest transcription on earth
        </div>

        <h1 className="text-5xl sm:text-6xl font-bold tracking-tight leading-tight mb-6">
          Speak. It types.
          <br />
          <span className="text-indigo-400">Anywhere on your PC.</span>
        </h1>

        <p className="text-lg text-slate-400 max-w-xl mx-auto mb-10 leading-relaxed">
          Hold a hotkey, speak naturally, release — your words appear wherever your cursor is.
          Free forever. Use your own API keys.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/login"
            className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 transition-colors px-6 py-3 rounded-xl font-semibold text-white"
          >
            Start for free <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/dashboard"
            className="flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 transition-colors px-6 py-3 rounded-xl font-semibold"
          >
            <Download className="w-4 h-4" /> Download app
          </Link>
        </div>

        {/* Demo visual */}
        <div className="mt-16 bg-[#111118] border border-white/8 rounded-2xl p-6 text-left max-w-2xl mx-auto">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-3 h-3 rounded-full bg-red-500/70" />
            <div className="w-3 h-3 rounded-full bg-yellow-500/70" />
            <div className="w-3 h-3 rounded-full bg-green-500/70" />
            <span className="ml-2 text-xs text-slate-500 font-mono">nidhi-flow</span>
          </div>
          <div className="space-y-2 font-mono text-sm">
            <p className="text-slate-500">══════════════════════════════════════════</p>
            <p className="text-slate-300"> Nidhi Flow — personal voice dictation</p>
            <p className="text-slate-500">══════════════════════════════════════════</p>
            <p className="text-slate-400">  Hotkey  : hold <span className="text-indigo-400">F9</span></p>
            <p className="text-slate-400">  Model   : Whisper Large v3 Turbo</p>
            <p className="text-slate-400">  Quit    : Ctrl+C</p>
            <p className="text-slate-500">══════════════════════════════════════════</p>
            <p className="text-green-400">🎙  Listening...</p>
            <p className="text-slate-400">⏱  Captured 2.1s, transcribing...</p>
            <p className="text-blue-400">📝 [0.64s] &quot;May I know how is the procedure?&quot;</p>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-5xl mx-auto px-6 py-20">
        <h2 className="text-2xl font-bold text-center mb-12 text-slate-200">Everything you need, nothing you don&apos;t</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { icon: Zap, title: "Blazing fast", desc: "Groq Whisper Large v3 Turbo transcribes in under 1 second" },
            { icon: Key, title: "Your keys, your data", desc: "Bring your own Groq + OpenRouter API keys. Zero cost for us, full control for you" },
            { icon: Mic, title: "Types anywhere", desc: "Works in any app — browser, Word, Slack, VS Code, anywhere" },
            { icon: History, title: "Voice history", desc: "Every transcription saved locally so you can search and reuse" },
            { icon: Download, title: "Lightweight", desc: "Single Python script, no bloat. Under 5MB download" },
            { icon: ArrowRight, title: "Coming soon", desc: "Control your PC from your phone. Send messages, open apps, by voice" },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="bg-[#111118] border border-white/8 rounded-xl p-5 hover:border-indigo-800/50 transition-colors">
              <div className="w-9 h-9 rounded-lg bg-indigo-950 border border-indigo-800/40 flex items-center justify-center mb-3">
                <Icon className="w-4 h-4 text-indigo-400" />
              </div>
              <h3 className="font-semibold text-slate-200 mb-1">{title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-2xl mx-auto px-6 py-20 text-center">
        <h2 className="text-3xl font-bold mb-4">Ready to speak faster?</h2>
        <p className="text-slate-400 mb-8">Free forever. No credit card. Just your own API keys.</p>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 transition-colors px-8 py-3.5 rounded-xl font-semibold text-white text-lg"
        >
          Get started <ArrowRight className="w-5 h-5" />
        </Link>
      </section>

      <footer className="border-t border-white/5 py-8 text-center text-sm text-slate-600">
        Nidhi Flow — open source voice dictation
      </footer>
    </div>
  );
}
