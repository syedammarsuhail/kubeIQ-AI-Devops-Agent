"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { insforge } from "@/lib/insforge";

export default function SignUp() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { data, error } = await insforge.auth.signUp({ email, password, name });
    if (error) { setError(error.message); setLoading(false); return; }
    if (data?.requireEmailVerification) {
      router.push(`/verify-email?email=${encodeURIComponent(email)}`);
    } else {
      router.push("/");
    }
  }

  return (
    <div className="min-h-screen bg-[#080c14] flex items-center justify-center p-6">
      <div className="w-full max-w-sm">

        <div className="flex items-center justify-center gap-2.5 mb-8">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center text-sm font-bold shadow-lg shadow-indigo-900/40">K</div>
          <span className="font-bold text-xl tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">KubeIQ</span>
        </div>

        <div className="rounded-2xl border border-[#1a2235] bg-[#0a0f1e] p-7">
          <h1 className="text-lg font-semibold text-white mb-1">Create your account</h1>
          <p className="text-slate-500 text-sm mb-6">Start diagnosing Kubernetes incidents with AI</p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Name">
              <input
                type="text" value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Your name"
                className="w-full bg-[#080c14] border border-[#1a2235] focus:border-indigo-500/60 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-slate-600 outline-none transition-colors"
              />
            </Field>
            <Field label="Email">
              <input
                type="email" required value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-[#080c14] border border-[#1a2235] focus:border-indigo-500/60 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-slate-600 outline-none transition-colors"
              />
            </Field>
            <Field label="Password">
              <input
                type="password" required value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full bg-[#080c14] border border-[#1a2235] focus:border-indigo-500/60 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-slate-600 outline-none transition-colors"
              />
            </Field>

            {error && <p className="text-red-400 text-xs bg-red-950/30 border border-red-900/40 rounded-lg px-3 py-2">{error}</p>}

            <button
              type="submit" disabled={loading}
              className="w-full mt-1 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg text-sm transition-all shadow-lg shadow-indigo-900/30"
            >
              {loading ? "Creating account..." : "Create Account"}
            </button>
          </form>
        </div>

        <p className="text-center text-slate-600 text-xs mt-5">
          Already have an account?{" "}
          <Link href="/sign-in" className="text-indigo-400 hover:text-indigo-300 transition-colors">Sign in</Link>
        </p>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-400 mb-1.5">{label}</label>
      {children}
    </div>
  );
}
