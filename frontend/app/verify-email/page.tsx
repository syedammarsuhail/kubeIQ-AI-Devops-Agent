"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { insforge } from "@/lib/insforge";

function VerifyForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email") || "";
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { data, error } = await insforge.auth.verifyEmail({ email, otp: code });
    if (error) { setError(error.message); setLoading(false); return; }
    if (data) {
      if (data.accessToken) { sessionStorage.setItem("insforge_token", data.accessToken); router.push("/"); }
      else router.push("/sign-in");
    }
  }

  return (
    <div className="min-h-screen bg-[#080c14] flex items-center justify-center p-6">
      <div className="w-full max-w-sm">

        <div className="flex items-center justify-center gap-2.5 mb-8">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center text-sm font-bold shadow-lg shadow-indigo-900/40">K</div>
          <span className="font-bold text-xl tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">KubeIQ</span>
        </div>

        <div className="rounded-2xl border border-[#1a2235] bg-[#0a0f1e] p-7 text-center">
          <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-xl mx-auto mb-4">✉</div>
          <h1 className="text-lg font-semibold text-white mb-1">Check your inbox</h1>
          <p className="text-slate-500 text-sm mb-6">
            We sent a 6-digit code to <span className="text-slate-300">{email}</span>
          </p>

          <form onSubmit={handleSubmit} className="space-y-4 text-left">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Verification Code</label>
              <input
                type="text" required maxLength={6} value={code}
                onChange={e => setCode(e.target.value.replace(/\D/g, ""))}
                placeholder="000000"
                className="w-full bg-[#080c14] border border-[#1a2235] focus:border-indigo-500/60 rounded-lg px-3.5 py-3 text-2xl text-white text-center font-mono tracking-[0.5em] placeholder-slate-700 outline-none transition-colors"
              />
            </div>

            {error && <p className="text-red-400 text-xs bg-red-950/30 border border-red-900/40 rounded-lg px-3 py-2">{error}</p>}

            <button
              type="submit" disabled={loading || code.length !== 6}
              className="w-full bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 disabled:opacity-40 text-white font-semibold py-2.5 rounded-lg text-sm transition-all shadow-lg shadow-indigo-900/30"
            >
              {loading ? "Verifying..." : "Verify Email"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmail() {
  return <Suspense><VerifyForm /></Suspense>;
}
