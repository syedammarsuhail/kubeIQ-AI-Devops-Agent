"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { insforge } from "@/lib/insforge";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

const STEPS = [
  { key: "Checking pods",         icon: "⬡", label: "Pod Health" },
  { key: "Collecting logs",       icon: "≡", label: "Log Collection" },
  { key: "Analyzing events",      icon: "◎", label: "Event Analysis" },
  { key: "Inspecting deployments",icon: "⊞", label: "Deployment Status" },
  { key: "Checking network",      icon: "⌁", label: "Network Inspection" },
  { key: "AI reasoning",          icon: "✦", label: "AI Reasoning" },
];

type Cluster = { name: string; cluster: string };
type HistoryItem = { id: string; root_cause: string; confidence: number; created_at: string };

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [selectedContext, setSelectedContext] = useState("");
  const [clustersError, setClustersError] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const [activeStep, setActiveStep] = useState<string>("");
  const [diagnosis, setDiagnosis] = useState<any>(null);
  const [investigation, setInvestigation] = useState<any>(null);
  const [isHealthy, setIsHealthy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);

  useEffect(() => {
    insforge.auth.getCurrentUser().then(({ data }) => {
      if (!data?.user) router.push("/sign-in");
      else { setUser(data.user); setAuthLoading(false); }
    });
  }, [router]);

  useEffect(() => {
    if (!user) return;
    fetch(`${API_BASE}/clusters`)
      .then(r => r.json())
      .then(data => {
        if (data.error) setClustersError(data.error);
        else {
          setClusters(data.clusters || []);
          setSelectedContext(data.current || data.clusters?.[0]?.name || "");
        }
      })
      .catch(() => setClustersError("Cannot reach backend"));
  }, [user]);

  const fetchHistory = useCallback(async () => {
    const { data } = await insforge.database
      .from("investigations").select()
      .order("created_at", { ascending: false }).limit(8);
    if (data) setHistory(data as HistoryItem[]);
  }, []);

  useEffect(() => { if (user) fetchHistory(); }, [user, fetchHistory]);

  async function handleInvestigate() {
    setLoading(true);
    setCompletedSteps([]);
    setActiveStep("");
    setDiagnosis(null);
    setInvestigation(null);
    setIsHealthy(false);
    setError(null);
    setExpandedSection(null);

    const token = sessionStorage.getItem("insforge_token") || "";
    try {
      const response = await fetch(`${API_BASE}/investigate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ context: selectedContext }),
      });
      if (!response.ok || !response.body) { setError("Investigation request failed."); setLoading(false); return; }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const payload = JSON.parse(line.slice(6));
            if (payload.step && !payload.done) {
              setActiveStep(payload.step);
              setCompletedSteps(prev => {
                const last = STEPS.findIndex(s => s.key === payload.step);
                return STEPS.slice(0, last).map(s => s.key);
              });
            }
            if (payload.done) {
              setActiveStep("");
              if (payload.error) {
                setError(payload.error);
              } else {
                setCompletedSteps(STEPS.map(s => s.key));
                setDiagnosis(payload.diagnosis);
                setInvestigation(payload.investigation);
                setIsHealthy(!!payload.healthy);
                fetchHistory();
              }
              setLoading(false);
            }
          } catch {}
        }
      }
    } catch (err: any) {
      setError(err.message || "Investigation failed.");
      setLoading(false);
    }
  }

  async function handleSignOut() {
    await insforge.auth.signOut();
    sessionStorage.removeItem("insforge_token");
    router.push("/sign-in");
  }

  const shortName = (name: string) => {
    if (name.startsWith("arn:aws:eks:")) {
      const parts = name.split(":");
      return `EKS · ${parts[parts.length - 1]}`;
    }
    return name;
  };

  if (authLoading) return (
    <div className="min-h-screen bg-[#080c14] flex items-center justify-center">
      <div className="flex items-center gap-3 text-slate-400">
        <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping" />
        Loading KubeIQ...
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#080c14] flex flex-col">

      {/* Navbar */}
      <nav className="border-b border-[#1a2235] bg-[#0a0f1e]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center text-xs font-bold">K</div>
            <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">KubeIQ</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs text-slate-500 hidden sm:block">{user?.email}</span>
            <button onClick={handleSignOut} className="text-xs text-slate-400 hover:text-white border border-[#1a2235] hover:border-slate-600 rounded-md px-3 py-1.5 transition-all">
              Sign out
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto w-full px-6 py-8 flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left Column */}
        <div className="lg:col-span-1 space-y-5">

          {/* Cluster Selector */}
          <Card>
            <CardHeader label="Clusters" />
            {clustersError ? (
              <div className="rounded-lg bg-red-950/30 border border-red-900/50 p-3 text-xs text-red-300 space-y-1">
                <p className="font-semibold text-red-200">Cannot load clusters</p>
                <p className="text-red-400/80">{clustersError}</p>
              </div>
            ) : clusters.length === 0 ? (
              <p className="text-slate-500 text-sm">No clusters found.</p>
            ) : (
              <div className="space-y-2">
                {clusters.map(c => (
                  <button
                    key={c.name}
                    onClick={() => setSelectedContext(c.name)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg border text-sm transition-all flex items-center gap-3 group ${
                      selectedContext === c.name
                        ? "bg-indigo-600/20 border-indigo-500/50 text-white"
                        : "bg-[#0d1424] border-[#1a2235] text-slate-400 hover:border-slate-600 hover:text-slate-200"
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${selectedContext === c.name ? "bg-indigo-400" : "bg-slate-600"}`} />
                    <span className="font-mono text-xs leading-snug truncate">{shortName(c.name)}</span>
                    {selectedContext === c.name && <span className="ml-auto text-indigo-400 text-xs">active</span>}
                  </button>
                ))}
              </div>
            )}
          </Card>

          {/* Scan Button */}
          <button
            onClick={handleInvestigate}
            disabled={loading || !selectedContext}
            className={`w-full py-3.5 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
              loading
                ? "bg-indigo-700/40 text-indigo-300 cursor-not-allowed border border-indigo-700/30"
                : "bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white shadow-lg shadow-indigo-900/40 btn-scan"
            }`}
          >
            {loading ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-indigo-300 border-t-transparent rounded-full animate-spin" />
                Investigating...
              </>
            ) : (
              <>
                <span className="text-base">⚡</span>
                Run Investigation
              </>
            )}
          </button>

          {/* History */}
          <Card>
            <CardHeader label="Recent Investigations" />
            {history.length === 0 ? (
              <p className="text-slate-600 text-xs">No investigations yet.</p>
            ) : (
              <div className="space-y-2">
                {history.map(inv => (
                  <div key={inv.id} className="flex items-start justify-between gap-2 py-2 border-b border-[#1a2235] last:border-0">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-300 truncate">{inv.root_cause}</p>
                      <p className="text-[10px] text-slate-600 mt-0.5">{new Date(inv.created_at).toLocaleString()}</p>
                    </div>
                    <ConfidencePill value={inv.confidence} />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-2 space-y-5">

          {/* Progress Tracker */}
          {(loading || completedSteps.length > 0) && (
            <Card className="animate-slide-in">
              <CardHeader label={loading ? "Investigation in progress" : "Investigation complete"} />
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {STEPS.map(step => {
                  const done = completedSteps.includes(step.key);
                  const active = activeStep === step.key;
                  return (
                    <div
                      key={step.key}
                      className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 border text-xs transition-all ${
                        done
                          ? "bg-emerald-950/30 border-emerald-800/40 text-emerald-400"
                          : active
                          ? "bg-indigo-950/40 border-indigo-700/40 text-indigo-300"
                          : "bg-[#0d1424] border-[#1a2235] text-slate-600"
                      }`}
                    >
                      <span className={active ? "animate-pulse" : ""}>{done ? "✓" : step.icon}</span>
                      <span className="font-medium">{step.label}</span>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Error */}
          {error && (
            <div className="rounded-xl border border-red-900/50 bg-red-950/20 p-5 animate-slide-in">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-red-400 text-base">✕</span>
                <p className="text-red-300 font-semibold text-sm">Investigation Failed</p>
              </div>
              <p className="text-red-400/80 text-xs leading-relaxed">{error}</p>
              <div className="mt-3 pt-3 border-t border-red-900/30 text-[11px] text-slate-500 space-y-0.5">
                <p>· Verify kubeconfig path in <code className="text-slate-400">backend/.env</code></p>
                <p>· Confirm kubectl is installed and cluster is reachable</p>
                <p>· Check OPENROUTER_API_KEY is set</p>
              </div>
            </div>
          )}

          {/* Healthy */}
          {isHealthy && (
            <div className="rounded-xl border border-emerald-800/40 bg-emerald-950/20 p-8 text-center animate-slide-in">
              <div className="w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-2xl mx-auto mb-4">✓</div>
              <p className="text-emerald-300 text-lg font-semibold">Cluster is Healthy</p>
              <p className="text-slate-500 text-sm mt-1">No critical issues detected across pods, events, deployments, or network.</p>
            </div>
          )}

          {/* Diagnosis */}
          {diagnosis && !isHealthy && (
            <div className="rounded-xl border border-[#1a2235] bg-[#0a0f1e] overflow-hidden animate-slide-in">
              <div className="px-5 py-4 border-b border-[#1a2235] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-indigo-400 text-sm">✦</span>
                  <h2 className="font-semibold text-sm text-white">AI Diagnosis</h2>
                </div>
                <ConfidencePill value={diagnosis.confidence} large />
              </div>

              <div className="p-5 space-y-5">
                <div className="rounded-lg bg-[#0d1424] border border-[#1a2235] p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-1.5">Root Cause</p>
                  <p className="text-white font-semibold leading-snug">{diagnosis.root_cause}</p>
                </div>

                <DiagRow label="Explanation" value={diagnosis.explanation} />
                <DiagRow label="Suggested Fix" value={diagnosis.fix} />

                {diagnosis.kubectl_command && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-1.5">kubectl Command</p>
                    <pre className="bg-[#060a12] border border-[#1a2235] rounded-lg p-3.5 text-xs text-emerald-400 font-mono overflow-x-auto leading-relaxed">
                      {diagnosis.kubectl_command}
                    </pre>
                  </div>
                )}

                {diagnosis.prevention && <DiagRow label="Prevention" value={diagnosis.prevention} />}
              </div>
            </div>
          )}

          {/* Evidence */}
          {investigation && !isHealthy && (
            <div className="space-y-3">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-600">Evidence</p>

              <EvidenceSection
                title="Pods"
                badge={investigation.pods.problematic_pods?.length || 0}
                badgeColor="red"
                expanded={expandedSection === "pods"}
                onToggle={() => setExpandedSection(expandedSection === "pods" ? null : "pods")}
              >
                <p className="text-xs text-slate-500 mb-3">
                  {investigation.pods.total_pods} total ·{" "}
                  {investigation.pods.healthy
                    ? <span className="text-emerald-400">all healthy</span>
                    : <span className="text-red-400">{investigation.pods.problematic_pods?.length} problematic</span>}
                </p>
                {investigation.pods.problematic_pods?.map((pod: any) => (
                  <div key={`${pod.namespace}/${pod.name}`} className="flex items-center justify-between bg-[#080c14] rounded-lg px-3 py-2 mb-1.5 border border-[#1a2235]">
                    <span className="font-mono text-xs text-amber-400">{pod.namespace}/{pod.name}</span>
                    <span className="text-xs bg-red-950/50 text-red-400 border border-red-900/40 rounded px-2 py-0.5">{pod.status}</span>
                  </div>
                ))}
              </EvidenceSection>

              <EvidenceSection
                title="Events"
                badge={investigation.events.warning_events?.length || 0}
                badgeColor="amber"
                expanded={expandedSection === "events"}
                onToggle={() => setExpandedSection(expandedSection === "events" ? null : "events")}
              >
                {!investigation.events.warning_events?.length
                  ? <p className="text-emerald-400 text-xs">No warning events</p>
                  : investigation.events.warning_events.slice(0, 8).map((ev: any, i: number) => (
                    <div key={i} className="bg-[#080c14] border border-[#1a2235] rounded-lg p-3 mb-1.5">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-semibold text-amber-400">{ev.reason}</span>
                        <span className="text-[10px] text-slate-600">{ev.namespace}/{ev.object}</span>
                        <span className="ml-auto text-[10px] text-slate-600">×{ev.count}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">{ev.message}</p>
                    </div>
                  ))}
              </EvidenceSection>

              <EvidenceSection
                title="Deployments"
                badge={investigation.deployments.unhealthy_deployments?.length || 0}
                badgeColor="red"
                expanded={expandedSection === "deployments"}
                onToggle={() => setExpandedSection(expandedSection === "deployments" ? null : "deployments")}
              >
                {!investigation.deployments.unhealthy_deployments?.length
                  ? <p className="text-emerald-400 text-xs">All deployments healthy</p>
                  : investigation.deployments.unhealthy_deployments.map((d: any) => (
                    <div key={`${d.namespace}/${d.name}`} className="flex items-center justify-between bg-[#080c14] border border-[#1a2235] rounded-lg px-3 py-2 mb-1.5">
                      <span className="font-mono text-xs text-amber-400">{d.namespace}/{d.name}</span>
                      <span className="text-xs text-slate-400">{d.ready}/{d.desired} ready</span>
                    </div>
                  ))}
              </EvidenceSection>

              <EvidenceSection
                title="Network"
                badge={investigation.network.network_issues?.length || 0}
                badgeColor="red"
                expanded={expandedSection === "network"}
                onToggle={() => setExpandedSection(expandedSection === "network" ? null : "network")}
              >
                {!investigation.network.network_issues?.length
                  ? <p className="text-emerald-400 text-xs">No network issues</p>
                  : investigation.network.network_issues.map((issue: any, i: number) => (
                    <div key={i} className="bg-[#080c14] border border-[#1a2235] rounded-lg p-3 mb-1.5">
                      <p className="font-mono text-xs text-amber-400 mb-1">{issue.namespace}/{issue.service}</p>
                      <p className="text-[11px] text-slate-400">{issue.issue}</p>
                    </div>
                  ))}
              </EvidenceSection>

              {Object.keys(investigation.logs).length > 0 && (
                <EvidenceSection
                  title="Logs"
                  badge={Object.keys(investigation.logs).length}
                  badgeColor="slate"
                  expanded={expandedSection === "logs"}
                  onToggle={() => setExpandedSection(expandedSection === "logs" ? null : "logs")}
                >
                  {Object.entries(investigation.logs).map(([pod, log]: [string, any]) => (
                    <div key={pod} className="mb-3">
                      <p className="font-mono text-xs text-amber-400 mb-1.5">{pod}</p>
                      <pre className="bg-[#060a12] border border-[#1a2235] rounded-lg p-3 text-[11px] text-slate-400 overflow-x-auto max-h-40 leading-relaxed">
                        {log.relevant_lines?.join("\n") || log.raw_tail?.join("\n") || "No logs captured"}
                      </pre>
                    </div>
                  ))}
                </EvidenceSection>
              )}
            </div>
          )}

          {/* Empty state */}
          {!loading && !diagnosis && !error && completedSteps.length === 0 && (
            <div className="rounded-xl border border-[#1a2235] bg-[#0a0f1e]/50 p-12 text-center">
              <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-3xl mx-auto mb-5">⚡</div>
              <p className="text-slate-300 font-semibold text-lg mb-2">Ready to investigate</p>
              <p className="text-slate-600 text-sm">Select a cluster and run an investigation to get an AI-powered root cause analysis.</p>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

/* ── Sub-components ── */

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-[#1a2235] bg-[#0a0f1e] p-4 ${className}`}>
      {children}
    </div>
  );
}

function CardHeader({ label }: { label: string }) {
  return <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-3">{label}</p>;
}

function DiagRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-1">{label}</p>
      <p className="text-slate-300 text-sm leading-relaxed">{value}</p>
    </div>
  );
}

function ConfidencePill({ value, large }: { value: number; large?: boolean }) {
  const color = value >= 80 ? "text-emerald-400 bg-emerald-950/50 border-emerald-800/50"
    : value >= 50 ? "text-amber-400 bg-amber-950/50 border-amber-800/50"
    : "text-red-400 bg-red-950/50 border-red-800/50";
  return (
    <span className={`border rounded-full font-bold ${large ? "px-3 py-1 text-xs" : "px-2 py-0.5 text-[10px]"} ${color}`}>
      {value}% confidence
    </span>
  );
}

function EvidenceSection({
  title, badge, badgeColor, expanded, onToggle, children,
}: {
  title: string; badge: number; badgeColor: string; expanded: boolean; onToggle: () => void; children: React.ReactNode;
}) {
  const badgeStyle = badgeColor === "red" && badge > 0 ? "bg-red-950/50 text-red-400 border-red-900/40"
    : badgeColor === "amber" && badge > 0 ? "bg-amber-950/50 text-amber-400 border-amber-900/40"
    : "bg-[#1a2235] text-slate-500 border-[#1a2235]";

  return (
    <div className="rounded-xl border border-[#1a2235] bg-[#0a0f1e] overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#0d1424] transition-colors"
      >
        <span className="text-sm font-medium text-slate-300">{title}</span>
        <div className="flex items-center gap-2">
          <span className={`text-[10px] border rounded-full px-2 py-0.5 font-semibold ${badgeStyle}`}>{badge}</span>
          <span className="text-slate-600 text-xs">{expanded ? "▲" : "▼"}</span>
        </div>
      </button>
      {expanded && <div className="px-4 pb-4 pt-1 border-t border-[#1a2235]">{children}</div>}
    </div>
  );
}
