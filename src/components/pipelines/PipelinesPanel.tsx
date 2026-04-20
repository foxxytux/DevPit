import React, { useEffect, useState } from "react";
import { cn, formatDuration, timeAgo } from "@/lib/utils";
import {
  backend,
  type IntegrationsConfig,
  type GitHubIntegration,
  type GitLabIntegration,
  type JenkinsIntegration,
} from "@/lib/backend";
import { generateId } from "@/lib/utils";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  GitBranch,
  GitCommit,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  User,
  Workflow,
  X,
  XCircle,
  SkipForward,
} from "lucide-react";

type RunStatus = "running" | "success" | "failed" | "pending" | "cancelled" | "skipped";
type Provider = "github" | "gitlab" | "jenkins";
type SelectedIntegration = { provider: Provider; id: string } | null;

interface NormalizedRun {
  id: string;
  provider: Provider;
  integrationLabel: string;
  pipelineName: string;
  branch: string;
  commit: string;
  author: string;
  message: string;
  status: RunStatus;
  startedAt: Date;
  duration?: number;
  url?: string;
}

const STATUS_CFG: Record<RunStatus, { icon: React.ReactNode; text: string; bg: string; label: string }> = {
  running: { icon: <Loader2 size={13} className="animate-spin" />, text: "text-[#58a6ff]", bg: "bg-[#1f3a5f]", label: "Running" },
  success: { icon: <CheckCircle2 size={13} />, text: "text-[#3fb950]", bg: "bg-[#143d27]", label: "Passed" },
  failed: { icon: <XCircle size={13} />, text: "text-[#f85149]", bg: "bg-[#4f1d1c]", label: "Failed" },
  pending: { icon: <Clock size={13} />, text: "text-[#8b949e]", bg: "bg-[#30363d]", label: "Pending" },
  cancelled: { icon: <XCircle size={13} />, text: "text-[#8b949e]", bg: "bg-[#30363d]", label: "Cancelled" },
  skipped: { icon: <SkipForward size={13} />, text: "text-[#8b949e]", bg: "bg-[#30363d]", label: "Skipped" },
};

async function fetchGitHub(cfg: GitHubIntegration): Promise<NormalizedRun[]> {
  const res = await fetch(`https://api.github.com/repos/${cfg.owner}/${cfg.repo}/actions/runs?per_page=25`, {
    headers: { Authorization: `Bearer ${cfg.token}`, "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return (data.workflow_runs ?? []).map((run: any): NormalizedRun => ({
    id: String(run.id),
    provider: "github",
    integrationLabel: cfg.label,
    pipelineName: run.name ?? run.display_title ?? "workflow run",
    branch: run.head_branch ?? "—",
    commit: (run.head_sha ?? "").slice(0, 7),
    author: run.actor?.login ?? "—",
    message: run.display_title ?? run.head_commit?.message ?? "",
    status: githubStatus(run.status, run.conclusion),
    startedAt: new Date(run.run_started_at ?? run.created_at),
    duration: run.run_started_at && run.updated_at
      ? Math.round((new Date(run.updated_at).getTime() - new Date(run.run_started_at).getTime()) / 1000)
      : undefined,
    url: run.html_url,
  }));
}

function githubStatus(status: string, conclusion: string | null): RunStatus {
  if (status === "in_progress" || status === "queued" || status === "waiting") return "running";
  if (status === "completed") {
    if (conclusion === "success") return "success";
    if (conclusion === "failure") return "failed";
    if (conclusion === "cancelled") return "cancelled";
    if (conclusion === "skipped") return "skipped";
  }
  return "pending";
}

async function fetchGitLab(cfg: GitLabIntegration): Promise<NormalizedRun[]> {
  const base = cfg.base_url.replace(/\/$/, "");
  const id = encodeURIComponent(cfg.project_id);
  const res = await fetch(`${base}/api/v4/projects/${id}/pipelines?per_page=25`, {
    headers: { "PRIVATE-TOKEN": cfg.token },
  });
  if (!res.ok) throw new Error(`GitLab API ${res.status}: ${await res.text()}`);
  const data: any[] = await res.json();
  return data.map((pipeline) => ({
    id: String(pipeline.id),
    provider: "gitlab",
    integrationLabel: cfg.label,
    pipelineName: `${cfg.label} #${pipeline.id}`,
    branch: pipeline.ref ?? "—",
    commit: (pipeline.sha ?? "").slice(0, 7),
    author: pipeline.user?.name ?? pipeline.user?.username ?? "—",
    message: pipeline.ref ?? "",
    status: gitlabStatus(pipeline.status),
    startedAt: new Date(pipeline.created_at),
    duration: pipeline.duration ?? undefined,
    url: pipeline.web_url,
  }));
}

function gitlabStatus(status: string): RunStatus {
  if (status === "running" || status === "pending") return "running";
  if (status === "success") return "success";
  if (status === "failed") return "failed";
  if (status === "canceled") return "cancelled";
  if (status === "skipped") return "skipped";
  return "pending";
}

async function fetchJenkins(cfg: JenkinsIntegration): Promise<NormalizedRun[]> {
  const url = cfg.url.replace(/\/$/, "");
  const auth = `Basic ${btoa(`${cfg.user}:${cfg.token}`)}`;
  const res = await fetch(`${url}/api/json?tree=jobs[name,builds[number,result,timestamp,duration,url]]`, {
    headers: { Authorization: auth },
  });
  if (!res.ok) throw new Error(`Jenkins API ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const runs: NormalizedRun[] = [];
  for (const job of data.jobs ?? []) {
    for (const build of (job.builds ?? []).slice(0, 10)) {
      runs.push({
        id: `${job.name}-${build.number}`,
        provider: "jenkins",
        integrationLabel: cfg.label,
        pipelineName: job.name,
        branch: "—",
        commit: `#${build.number}`,
        author: "—",
        message: `Build #${build.number}`,
        status: jenkinsStatus(build.result),
        startedAt: new Date(build.timestamp),
        duration: build.duration ? Math.round(build.duration / 1000) : undefined,
        url: build.url,
      });
    }
  }
  return runs.sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime()).slice(0, 25);
}

function jenkinsStatus(result: string | null): RunStatus {
  if (result === null) return "running";
  if (result === "SUCCESS") return "success";
  if (result === "FAILURE" || result === "UNSTABLE") return "failed";
  if (result === "ABORTED") return "cancelled";
  return "pending";
}

function AddIntegrationForm({ onSave, onCancel }: { onSave: (provider: Provider, data: any) => void; onCancel: () => void; }) {
  const [provider, setProvider] = useState<Provider>("github");
  const [form, setForm] = useState({
    label: "",
    owner: "",
    repo: "",
    token: "",
    base_url: "https://gitlab.com",
    project_id: "",
    url: "",
    user: "",
  });

  const set = (key: string, value: string) => setForm((state) => ({ ...state, [key]: value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const base = { id: generateId(), label: form.label };
    if (provider === "github") onSave("github", { ...base, owner: form.owner, repo: form.repo, token: form.token });
    else if (provider === "gitlab") onSave("gitlab", { ...base, base_url: form.base_url, project_id: form.project_id, token: form.token });
    else onSave("jenkins", { ...base, url: form.url, user: form.user, token: form.token });
  };

  const fields: Record<Provider, { key: string; label: string; placeholder: string }[]> = {
    github: [
      { key: "label", label: "Label", placeholder: "my-api" },
      { key: "owner", label: "Owner / Org", placeholder: "myorg" },
      { key: "repo", label: "Repository", placeholder: "my-repo" },
      { key: "token", label: "Personal Access Token", placeholder: "ghp_…" },
    ],
    gitlab: [
      { key: "label", label: "Label", placeholder: "my-project" },
      { key: "base_url", label: "GitLab URL", placeholder: "https://gitlab.com" },
      { key: "project_id", label: "Project ID or path", placeholder: "myorg/my-repo" },
      { key: "token", label: "Access Token", placeholder: "glpat-…" },
    ],
    jenkins: [
      { key: "label", label: "Label", placeholder: "Jenkins" },
      { key: "url", label: "Jenkins URL", placeholder: "https://ci.example.com" },
      { key: "user", label: "Username", placeholder: "admin" },
      { key: "token", label: "API Token", placeholder: "…" },
    ],
  };

  return (
    <div className="mx-auto max-w-xl p-8">
      <div className="rounded-lg border border-[var(--vp-border)] bg-[var(--vp-surface)] p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-[14px] font-semibold text-[var(--vp-text-primary)]">Add automation integration</h2>
          <button onClick={onCancel} className="toolbar-button"><X size={14} /></button>
        </div>

        <div className="mb-5 flex items-center gap-1">
          {(["github", "gitlab", "jenkins"] as Provider[]).map((entry) => (
            <button
              key={entry}
              onClick={() => setProvider(entry)}
              className={cn(
                "pill-tab text-[11px] capitalize",
                provider === entry ? "bg-[var(--vp-surface-elevated)] text-[var(--vp-text-primary)]" : "text-[var(--vp-text-muted)] hover:text-[var(--vp-text-secondary)]"
              )}
            >
              {entry}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="space-y-3">
          {fields[provider].map((field) => (
            <div key={field.key}>
              <label className="mb-1 block text-[11px] text-[var(--vp-text-muted)]">{field.label}</label>
              <input
                type={field.key === "token" ? "password" : "text"}
                value={(form as Record<string, string>)[field.key]}
                onChange={(e) => set(field.key, e.target.value)}
                placeholder={field.placeholder}
                className="w-full"
              />
            </div>
          ))}
          <div className="flex gap-2 pt-2">
            <button type="submit" className="button-primary flex-1">Add integration</button>
            <button type="button" onClick={onCancel} className="button-secondary">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function PipelinesPanel() {
  const [config, setConfig] = useState<IntegrationsConfig>({ github: [], gitlab: [], jenkins: [] });
  const [runs, setRuns] = useState<NormalizedRun[]>([]);
  const [selected, setSelected] = useState<SelectedIntegration>(null);
  const [selectedRun, setSelectedRun] = useState<NormalizedRun | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [filter, setFilter] = useState<"all" | "running" | "failed" | "success">("all");

  useEffect(() => {
    backend.loadIntegrationsConfig().then(setConfig).catch(() => {});
  }, []);

  const allIntegrations = [
    ...config.github.map((integration) => ({ ...integration, provider: "github" as Provider })),
    ...config.gitlab.map((integration) => ({ ...integration, provider: "gitlab" as Provider })),
    ...config.jenkins.map((integration) => ({ ...integration, provider: "jenkins" as Provider })),
  ];

  const fetchRuns = async (provider: Provider, id: string) => {
    setLoading(true);
    setFetchError(null);
    setRuns([]);
    try {
      let result: NormalizedRun[] = [];
      if (provider === "github") {
        const cfg = config.github.find((integration) => integration.id === id);
        if (cfg) result = await fetchGitHub(cfg);
      } else if (provider === "gitlab") {
        const cfg = config.gitlab.find((integration) => integration.id === id);
        if (cfg) result = await fetchGitLab(cfg);
      } else {
        const cfg = config.jenkins.find((integration) => integration.id === id);
        if (cfg) result = await fetchJenkins(cfg);
      }
      setRuns(result);
      setSelectedRun(result[0] ?? null);
    } catch (error) {
      setFetchError(error instanceof Error ? error.message : String(error));
    } finally {
      setLoading(false);
    }
  };

  const selectIntegration = (provider: Provider, id: string) => {
    setSelected({ provider, id });
    setSelectedRun(null);
    void fetchRuns(provider, id);
  };

  const removeIntegration = async (provider: Provider, id: string) => {
    const next: IntegrationsConfig = {
      github: provider === "github" ? config.github.filter((integration) => integration.id !== id) : config.github,
      gitlab: provider === "gitlab" ? config.gitlab.filter((integration) => integration.id !== id) : config.gitlab,
      jenkins: provider === "jenkins" ? config.jenkins.filter((integration) => integration.id !== id) : config.jenkins,
    };
    setConfig(next);
    await backend.saveIntegrationsConfig(next);
    if (selected?.id === id) {
      setSelected(null);
      setRuns([]);
      setSelectedRun(null);
    }
  };

  const addIntegration = async (provider: Provider, data: any) => {
    const next: IntegrationsConfig = { ...config, [provider]: [...(config as any)[provider], data] };
    setConfig(next);
    await backend.saveIntegrationsConfig(next);
    setShowAdd(false);
    selectIntegration(provider, data.id);
  };

  const filtered = runs.filter((run) => filter === "all" || run.status === filter);

  if (showAdd) {
    return (
      <div className="h-full overflow-y-auto bg-[var(--vp-bg)]">
        <AddIntegrationForm onSave={addIntegration} onCancel={() => setShowAdd(false)} />
      </div>
    );
  }

  return (
    <div className="flex h-full bg-[var(--vp-bg)]">
      <div className="flex w-56 shrink-0 flex-col border-r border-[var(--vp-border)] bg-[var(--vp-sidebar)]">
        <div className="flex items-center justify-between border-b border-[var(--vp-border)] px-3 py-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--vp-text-muted)]">Integrations</span>
          <button onClick={() => setShowAdd(true)} className="toolbar-button" title="Add integration">
            <Plus size={12} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto py-1">
          {allIntegrations.length === 0 ? (
            <div className="px-3 py-4 text-[12px] text-[var(--vp-text-muted)]">
              No integrations yet.<br />
              <button onClick={() => setShowAdd(true)} className="mt-1 text-[var(--vp-accent)] hover:underline">Add one →</button>
            </div>
          ) : allIntegrations.map((integration) => (
            <div
              key={integration.id}
              onClick={() => selectIntegration(integration.provider, integration.id)}
              className={cn(
                "group flex cursor-pointer items-center gap-2 px-3 py-2 transition-colors",
                selected?.id === integration.id ? "bg-[var(--vp-surface-elevated)]" : "hover:bg-[var(--vp-surface)]"
              )}
            >
              <Workflow size={11} className="text-[var(--vp-text-muted)]" />
              <div className="min-w-0 flex-1">
                <div className={cn("truncate text-[12px]", selected?.id === integration.id ? "text-[var(--vp-text-primary)]" : "text-[var(--vp-text-secondary)]")}>{integration.label}</div>
                <div className="text-[10px] capitalize text-[var(--vp-text-muted)]">{integration.provider}</div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  void removeIntegration(integration.provider, integration.id);
                }}
                className="opacity-0 transition-opacity group-hover:opacity-100 text-[var(--vp-text-muted)] hover:text-[#f85149]"
              >
                <Trash2 size={10} />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex w-[420px] shrink-0 flex-col border-r border-[var(--vp-border)] bg-[var(--vp-panel)]">
        {selected ? (
          <>
            <div className="flex items-center gap-2 border-b border-[var(--vp-border)] px-4 py-2.5 shrink-0">
              <div className="flex items-center gap-1">
                {(["all", "running", "failed", "success"] as const).map((entry) => (
                  <button
                    key={entry}
                    onClick={() => setFilter(entry)}
                    className={cn(
                      "pill-tab text-[11px] capitalize",
                      filter === entry ? "bg-[var(--vp-surface-elevated)] text-[var(--vp-text-primary)]" : "text-[var(--vp-text-muted)] hover:text-[var(--vp-text-secondary)]"
                    )}
                  >
                    {entry}
                  </button>
                ))}
              </div>
              <button onClick={() => void fetchRuns(selected.provider, selected.id)} className="ml-auto toolbar-button" title="Refresh runs">
                <RefreshCw size={12} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {loading && <div className="p-4 text-[12px] text-[var(--vp-text-muted)]">Loading…</div>}
              {fetchError && <div className="p-4 text-[12px] text-[#f85149]">{fetchError}</div>}
              {!loading && !fetchError && filtered.map((run) => {
                const cfg = STATUS_CFG[run.status];
                return (
                  <div
                    key={run.id}
                    onClick={() => setSelectedRun(run)}
                    className={cn(
                      "cursor-pointer border-b border-[var(--vp-border-subtle)] px-4 py-3 transition-colors",
                      selectedRun?.id === run.id ? "bg-[var(--vp-surface-elevated)] border-l-2 border-l-[var(--vp-accent)]" : "hover:bg-[var(--vp-surface)]"
                    )}
                  >
                    <div className="mb-1 flex items-center gap-2">
                      <span className={cfg.text}>{cfg.icon}</span>
                      <span className="truncate text-[12px] font-medium text-[var(--vp-text-primary)]">{run.pipelineName}</span>
                    </div>
                    <div className="mb-1 flex items-center gap-2 text-[11px] text-[var(--vp-text-muted)]">
                      <GitBranch size={10} />
                      <span className="font-mono text-[var(--vp-text-secondary)]">{run.branch}</span>
                      <GitCommit size={10} />
                      <span className="font-mono text-[var(--vp-text-secondary)]">{run.commit}</span>
                    </div>
                    <div className="mb-1.5 truncate text-[11px] text-[var(--vp-text-muted)]">{run.message || "No commit message"}</div>
                    <div className="flex items-center gap-3 text-[10px] text-[var(--vp-text-muted)]">
                      <span className="inline-flex items-center gap-1"><User size={9} />{run.author}</span>
                      <span>{timeAgo(run.startedAt)}</span>
                      {run.duration !== undefined && run.duration > 0 && <span className="inline-flex items-center gap-1"><Clock size={9} />{formatDuration(run.duration)}</span>}
                    </div>
                  </div>
                );
              })}
              {!loading && !fetchError && filtered.length === 0 && (
                <div className="p-4 text-[12px] text-[var(--vp-text-muted)]">
                  {runs.length > 0 ? "No runs match the current filter." : "No runs yet for this integration."}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center p-6 text-center text-[12px] text-[var(--vp-text-muted)]">
            Select an integration to see real pipeline runs.
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto bg-[var(--vp-bg)] p-6">
        {selectedRun ? <RunDetail run={selectedRun} /> : <EmptyRunState />}
      </div>
    </div>
  );
}

function RunDetail({ run }: { run: NormalizedRun }) {
  const cfg = STATUS_CFG[run.status];
  return (
    <div className="mx-auto w-full max-w-4xl rounded-lg border border-[var(--vp-border)] bg-[var(--vp-surface)] p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex items-center gap-3">
            <span className={cn("inline-flex h-10 w-10 items-center justify-center rounded-lg", cfg.bg, cfg.text)}>{cfg.icon}</span>
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--vp-text-primary)]">{run.pipelineName}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--vp-text-muted)]">
                <span className="badge bg-[var(--vp-surface-elevated)] text-[var(--vp-text-muted)] capitalize">{run.provider}</span>
                <span className="badge bg-[var(--vp-surface-elevated)] text-[var(--vp-text-muted)]">{run.integrationLabel}</span>
              </div>
            </div>
          </div>
          <p className="text-[12px] text-[var(--vp-text-secondary)]">{run.message || "No commit message attached to this run."}</p>
        </div>
        {run.url && (
          <a href={run.url} target="_blank" rel="noreferrer" className="button-secondary inline-flex items-center gap-2">
            <ExternalLink size={12} /> Open
          </a>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        <DetailCard label="Status" value={cfg.label} tone={cfg.text} />
        <DetailCard label="Branch" value={run.branch} mono />
        <DetailCard label="Commit" value={run.commit || "—"} mono />
        <DetailCard label="Author" value={run.author} />
        <DetailCard label="Started" value={run.startedAt.toLocaleString()} />
        <DetailCard label="Duration" value={run.duration !== undefined ? formatDuration(run.duration) : "—"} />
      </div>
    </div>
  );
}

function EmptyRunState() {
  return (
    <div className="flex flex-1 items-center justify-center text-center">
      <div>
        <div className="mb-2 text-[14px] font-medium text-[var(--vp-text-primary)]">No run selected</div>
        <div className="text-[12px] text-[var(--vp-text-muted)]">Select a real CI run from the list to inspect its details.</div>
      </div>
    </div>
  );
}

function DetailCard({ label, value, tone, mono }: { label: string; value: string; tone?: string; mono?: boolean }) {
  return (
    <div className="rounded-md border border-[var(--vp-border)] bg-[var(--vp-panel)] px-4 py-3">
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--vp-text-muted)]">{label}</div>
      <div className={cn("text-[13px] text-[var(--vp-text-primary)]", tone, mono && "font-mono")}>{value}</div>
    </div>
  );
}
