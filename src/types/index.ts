// ─────────────────────────────────────────────
// Core types for DevPit
// ─────────────────────────────────────────────

export type ViewId =
  | "editor"
  | "terminal"
  | "ssh"
  | "files"
  | "docker"
  | "systemd"
  | "logs"
  | "metrics"
  | "audit"
  | "pipelines";

export type BottomPanelTab = "terminal" | "logs";

// ── Editor ──────────────────────────────────
export interface EditorTab {
  id: string;
  name: string;
  path: string | null;
  content: string;
  language: string;
  isDirty: boolean;
  isRemote: boolean;
  remoteHost?: string;
  openedAt?: string;
  lastViewedAt?: string;
  accessCount?: number;
}

export interface FileBrowserState {
  mode: "local" | "remote";
  localCwd: string;
  remoteHostId: string | null;
  remoteCwd: string;
}

export interface WorkspaceState {
  editor: {
    tabs: EditorTab[];
    activeTabId: string | null;
    splitViewEnabled: boolean;
    activePane: "primary" | "secondary";
    primaryPaneTabId: string | null;
    secondaryPaneTabId: string | null;
    splitLayout: [number, number];
  };
  ui: {
    activeView: ViewId;
    activeHostId: string | null;
    sidebarWidth: number;
    bottomPanelHeight: number;
    bottomPanelOpen: boolean;
    bottomPanelTab: BottomPanelTab;
    sidebarCollapsed: boolean;
    rightSidebarOpen: boolean;
    rightSidebarExplorerOpen: boolean;
    rightSidebarTerminalOpen: boolean;
    rightSidebarWidth: number;
    rightSidebarExplorerHeight: number;
    editorDiagnosticsOpen: boolean;
    zoomLevel: number;
  };
  fileBrowser: FileBrowserState;
}

// ── Terminal ─────────────────────────────────
export type TerminalType = "local" | "ssh";

export interface TerminalSession {
  id: string;
  title: string;
  type: TerminalType;
  host?: string;
  pid?: number;
  isActive: boolean;
  createdAt: Date;
}

// ── SSH ──────────────────────────────────────
export interface SSHHost {
  id: string;
  label: string;
  host: string;
  port: number;
  user: string;
  identityFile?: string;
  group?: string;
  tags?: string[];
  lastConnected?: Date;
  isFavorite: boolean;
}

// ── Files ─────────────────────────────────────
export interface FileEntry {
  name: string;
  path: string;
  is_dir: boolean;
  size: number;
}

// ── Docker ───────────────────────────────────
export type ContainerStatus = "running" | "stopped" | "paused" | "restarting" | "exited";

export interface DockerContainer {
  id: string;
  name: string;
  image: string;
  status: ContainerStatus;
  ports: string;
  created: string;
  cpu: number;
  memory: number;
  memoryLimit: number;
}

export interface DockerImage {
  id: string;
  repository: string;
  tag: string;
  size: number;
  created: string;
}

// ── Systemd ──────────────────────────────────
export type ServiceStatus = "active" | "inactive" | "failed" | "activating" | "deactivating" | "unknown";

export interface SystemdService {
  name: string;
  description: string;
  status: ServiceStatus;
  subState: string;
  loadState: string;
  unitFile?: string;
  pid?: number;
  memory?: number;
}

// ── Logs ─────────────────────────────────────
export type LogLevel = "debug" | "info" | "warn" | "error" | "critical";

export interface LogEntry {
  id: string;
  timestamp: Date;
  level: LogLevel;
  source: string;
  message: string;
  raw?: string;
}

export interface LogSource {
  id: string;
  name: string;
  type: "journald" | "file" | "docker" | "remote";
  path?: string;
  service?: string;
  host?: string;
}

// ── Metrics ──────────────────────────────────
export interface MetricPoint {
  time: number;
  value: number;
}

export interface SystemMetrics {
  cpu: number;
  memory: number;
  memoryTotal: number;
  memoryUsed: number;
  diskRead: number;
  diskWrite: number;
  netIn: number;
  netOut: number;
  loadAvg: [number, number, number];
  uptime: string;
  hostname: string;
}

// ── CI/CD Pipelines ──────────────────────────
export type PipelineStatus = "success" | "failed" | "running" | "pending" | "cancelled" | "skipped";

export interface PipelineRun {
  id: string;
  pipelineId: string;
  pipelineName: string;
  provider: "github" | "gitlab" | "jenkins" | "custom";
  branch: string;
  commit: string;
  commitMessage: string;
  author: string;
  status: PipelineStatus;
  duration?: number;
  startedAt: Date;
  finishedAt?: Date;
  stages: PipelineStage[];
  url?: string;
}

export interface PipelineStage {
  name: string;
  status: PipelineStatus;
  duration?: number;
  jobs: PipelineJob[];
}

export interface PipelineJob {
  name: string;
  status: PipelineStatus;
  duration?: number;
  log?: string;
}

// ── Infrastructure ────────────────────────────
export interface VMNode {
  id: string;
  name: string;
  node: string;
  type: "vm" | "container";
  status: "running" | "stopped" | "paused";
  cpu: number;
  cpuMax: number;
  memory: number;
  memoryMax: number;
  disk: number;
  diskMax: number;
  uptime?: string;
  ip?: string;
  tags?: string[];
}

// ── DevOps Workspace ─────────────────────────
export interface DevOpsAuditEntry {
  id: string;
  kind: "command" | "codex" | "note" | "file";
  title: string;
  detail: string;
  status: "success" | "failed" | "info";
  createdAt: string;
}

export interface DevOpsWorkspace {
  notes: string;
  auditLog: DevOpsAuditEntry[];
}
