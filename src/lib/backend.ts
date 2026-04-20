import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type {
  DevOpsWorkspace,
  FileEntry,
  SSHHost,
  DockerContainer,
  DockerImage,
  SystemdService,
  LogEntry,
  SystemMetrics,
  WorkspaceState,
} from "@/types";

export interface CommandResult {
  stdout: string;
  stderr: string;
  exit_code: number;
}

export interface ValidationIssue {
  level: "error" | "warn" | "info";
  message: string;
  line?: number | null;
  column?: number | null;
}

interface RawSSHHost {
  id: string; label: string; host: string; port: number; user: string;
  identity_file?: string | null; group?: string | null;
  is_favorite: boolean; last_connected?: string | null;
}

interface RawDockerContainer {
  id: string; name: string; image: string; status: string; ports: string; created: string;
}

interface RawDockerImage {
  id: string; repository: string; tag: string; size: string; created: string;
}

interface RawSystemdService {
  name: string; description: string; status: string; sub_state: string; load_state: string;
}

interface RawLogEntry {
  id: string; timestamp: string; level: string; source: string; message: string;
}

interface RawProcessInfo {
  pid: string; name: string; cpu: number; memory: number; status: string;
}

interface RawSystemMetrics {
  hostname: string; uptime: string; cpu: number; memory: number;
  memory_total: number; memory_used: number;
  swap_total: number; swap_used: number;
  load_avg: [number, number, number]; top_processes: RawProcessInfo[];
}

export interface GitHubIntegration {
  id: string; label: string; owner: string; repo: string; token: string;
}
export interface GitLabIntegration {
  id: string; label: string; base_url: string; project_id: string; token: string;
}
export interface JenkinsIntegration {
  id: string; label: string; url: string; user: string; token: string;
}
export interface IntegrationsConfig {
  github: GitHubIntegration[];
  gitlab: GitLabIntegration[];
  jenkins: JenkinsIntegration[];
}

function mapSSHHost(host: RawSSHHost): SSHHost {
  return {
    id: host.id, label: host.label, host: host.host, port: host.port, user: host.user,
    identityFile: host.identity_file ?? undefined,
    group: host.group ?? undefined,
    isFavorite: host.is_favorite,
    lastConnected: host.last_connected ? new Date(host.last_connected) : undefined,
  };
}

function mapToRawSSHHost(host: SSHHost): RawSSHHost {
  return {
    id: host.id, label: host.label, host: host.host, port: host.port, user: host.user,
    identity_file: host.identityFile ?? null,
    group: host.group ?? null,
    is_favorite: host.isFavorite,
    last_connected: host.lastConnected?.toISOString() ?? null,
  };
}

function getErrorMessage(result: CommandResult) {
  return result.stderr.trim() || result.stdout.trim() || `Command failed with exit code ${result.exit_code}`;
}

async function runCommand(commandLine: string, sshTarget?: SSHHost | null, cwd?: string) {
  const result = await invoke<CommandResult>("run_shell_command", {
    commandLine,
    cwd,
    sshTarget: sshTarget ? mapToRawSSHHost(sshTarget) : null,
  });
  if (result.exit_code !== 0) {
    throw new Error(getErrorMessage(result));
  }
  return result.stdout;
}

function parseLoadAverage(value: string): [number, number, number] {
  const parts = value.trim().split(/\s+/).map((entry) => Number(entry));
  return [
    parts[0] || 0,
    parts[1] || 0,
    parts[2] || 0,
  ];
}

function parseMetricLineMap(stdout: string) {
  return stdout.split("\n").reduce<Record<string, string>>((acc, line) => {
    const [key, ...rest] = line.split("=");
    if (key) acc[key] = rest.join("=");
    return acc;
  }, {});
}

export const backend = {
  // PTY
  ptyCreate: (id: string, opts: {
    isSsh: boolean; sshUser?: string | null; sshHostAddr?: string | null;
    sshPort?: number | null; sshKey?: string | null; cwd?: string | null;
    rows?: number; cols?: number;
  }) => invoke<void>("pty_create", {
    id, isSsh: opts.isSsh,
    sshUser: opts.sshUser ?? null,
    sshHostAddr: opts.sshHostAddr ?? null,
    sshPort: opts.sshPort ?? null,
    sshKey: opts.sshKey ?? null,
    cwd: opts.cwd ?? null,
    rows: opts.rows ?? 24,
    cols: opts.cols ?? 120,
  }),
  ptyWrite: (id: string, data: number[]) => invoke<void>("pty_write", { id, data }),
  ptyResize: (id: string, rows: number, cols: number) => invoke<void>("pty_resize", { id, rows, cols }),
  ptyClose: (id: string) => invoke<void>("pty_close", { id }),
  listenPtyData: (id: string, cb: (data: Uint8Array) => void) =>
    listen<number[]>(`pty-data-${id}`, (e) => cb(new Uint8Array(e.payload))),
  listenPtyExit: (id: string, cb: () => void) =>
    listen(`pty-exit-${id}`, cb),

  // Files
  getHomeDir: () => invoke<string>("get_home_dir"),
  listDirectory: (path: string) => invoke<FileEntry[]>("list_directory", { path }),
  listRemoteDirectory: (host: SSHHost, path: string) =>
    invoke<FileEntry[]>("list_remote_directory", {
      sshUser: host.user,
      sshHostAddr: host.host,
      sshPort: host.port,
      sshKey: host.identityFile ?? null,
      path,
    }),
  readFile: (path: string) => invoke<string>("read_file", { path }),
  writeFile: (path: string, content: string) => invoke<void>("write_file", { path, content }),
  runShellCommand: (commandLine: string, cwd?: string, sshTarget?: SSHHost | null) =>
    invoke<CommandResult>("run_shell_command", {
      commandLine, cwd,
      sshTarget: sshTarget ? mapToRawSSHHost(sshTarget) : null,
    }),
  runShellCommandRaw: (commandLine: string, cwd?: string, sshTarget?: SSHHost | null) =>
    invoke<CommandResult>("run_shell_command", {
      commandLine, cwd,
      sshTarget: sshTarget ? mapToRawSSHHost(sshTarget) : null,
    }),

  // SSH hosts
  loadSSHHosts: async (): Promise<SSHHost[]> => {
    const hosts = await invoke<RawSSHHost[]>("load_ssh_hosts");
    return hosts.map(mapSSHHost);
  },
  saveSSHHosts: (hosts: SSHHost[]) =>
    invoke<void>("save_ssh_hosts", { hosts: hosts.map(mapToRawSSHHost) }),

  // Integrations
  loadIntegrationsConfig: () => invoke<IntegrationsConfig>("load_integrations_config"),
  saveIntegrationsConfig: (config: IntegrationsConfig) =>
    invoke<void>("save_integrations_config", { config }),

  // Workspace
  loadWorkspaceState: () => invoke<WorkspaceState | null>("load_workspace_state"),
  saveWorkspaceState: (state: WorkspaceState) =>
    invoke<void>("save_workspace_state", { state }),
  loadDevOpsWorkspace: () => invoke<DevOpsWorkspace | null>("load_devops_workspace"),
  saveDevOpsWorkspace: (workspace: DevOpsWorkspace) =>
    invoke<void>("save_devops_workspace", { workspace }),
  validateBuffer: (path: string | null, content: string) =>
    invoke<ValidationIssue[]>("validate_buffer", { path, content }),

  // Docker
  listDockerContainers: async (sshTarget?: SSHHost | null): Promise<DockerContainer[]> => {
    const stdout = await runCommand("docker ps -a --format '{{json .}}'", sshTarget);
    return stdout
      .split("\n")
      .filter((line) => line.trim())
      .map((line) => JSON.parse(line) as Record<string, string>)
      .map((c) => ({
        id: c.ID ?? "",
        name: c.Names ?? "",
        image: c.Image ?? "",
        status: (c.Status?.toLowerCase().includes("up")
          ? "running"
          : c.Status?.toLowerCase().includes("paused")
            ? "paused"
            : c.Status?.toLowerCase().includes("restarting")
              ? "restarting"
              : c.Status?.toLowerCase().includes("exited")
                ? "exited"
                : "stopped") as DockerContainer["status"],
        ports: c.Ports ?? "",
        created: c.RunningFor ?? "",
        cpu: 0,
        memory: 0,
        memoryLimit: 0,
      }));
  },
  listDockerImages: async (sshTarget?: SSHHost | null): Promise<DockerImage[]> => {
    const stdout = await runCommand("docker images --format '{{json .}}'", sshTarget);
    return stdout
      .split("\n")
      .filter((line) => line.trim())
      .map((line) => JSON.parse(line) as Record<string, string>)
      .map((img) => ({
        id: img.ID ?? "",
        repository: img.Repository ?? "",
        tag: img.Tag ?? "",
        size: 0,
        created: img.CreatedSince ?? "",
      }));
  },
  dockerAction: async (containerId: string, action: string, sshTarget?: SSHHost | null) => {
    await runCommand(`docker ${action} ${containerId}`, sshTarget);
  },
  dockerRemoveContainer: async (containerId: string, sshTarget?: SSHHost | null) => {
    await runCommand(`docker rm -f ${containerId}`, sshTarget);
  },
  dockerRemoveImage: async (imageId: string, sshTarget?: SSHHost | null) => {
    await runCommand(`docker rmi ${imageId}`, sshTarget);
  },
  dockerBuildImage: async (
    options: { contextPath: string; tag: string; dockerfilePath?: string; buildArgs?: string },
    sshTarget?: SSHHost | null,
  ) => {
    const dockerfileArg = options.dockerfilePath?.trim() ? ` -f ${shellEscape(options.dockerfilePath.trim())}` : "";
    const tagArg = options.tag.trim() ? ` -t ${shellEscape(options.tag.trim())}` : "";
    const buildArgs = options.buildArgs?.trim() ? ` ${options.buildArgs.trim()}` : "";
    await runCommand(
      `cd ${shellEscape(options.contextPath.trim())} && docker build${dockerfileArg}${tagArg}${buildArgs} .`,
      sshTarget,
    );
  },
  dockerRunContainer: async (
    options: { image: string; name?: string; ports?: string; envVars?: string; extraArgs?: string; command?: string },
    sshTarget?: SSHHost | null,
  ) => {
    const nameArg = options.name?.trim() ? ` --name ${shellEscape(options.name.trim())}` : "";
    const portArg = options.ports?.trim()
      ? ` ${options.ports.trim().split(/\s+/).filter(Boolean).map((port) => `-p ${shellEscape(port)}`).join(" ")}`
      : "";
    const envArg = options.envVars?.trim()
      ? ` ${options.envVars.trim().split(/\s+/).filter(Boolean).map((entry) => `-e ${shellEscape(entry)}`).join(" ")}`
      : "";
    const extraArg = options.extraArgs?.trim() ? ` ${options.extraArgs.trim()}` : "";
    const commandArg = options.command?.trim() ? ` ${options.command.trim()}` : "";
    await runCommand(
      `docker run -d${nameArg}${portArg}${envArg}${extraArg} ${shellEscape(options.image.trim())}${commandArg}`,
      sshTarget,
    );
  },
  dockerLogs: (containerId: string, tail = 200, sshTarget?: SSHHost | null) =>
    runCommand(`docker logs --tail ${tail} ${containerId} 2>&1`, sshTarget),

  // systemd
  listSystemdServices: async (sshTarget?: SSHHost | null): Promise<SystemdService[]> => {
    const stdout = await runCommand(
      "systemctl list-units --type=service --all --plain --no-legend --no-pager",
      sshTarget,
    );
    return stdout
      .split("\n")
      .filter((line) => line.trim())
      .map((line) => {
        const parts = line.trim().split(/\s+/);
        const [name = "", loadState = "", status = "", subState = "", ...description] = parts;
        return {
          name,
          description: description.join(" "),
          status: (["active", "inactive", "failed", "activating", "deactivating"].includes(status)
            ? status : "unknown") as SystemdService["status"],
          subState,
          loadState,
        };
      });
  },
  systemdAction: async (service: string, action: string, sshTarget?: SSHHost | null) => {
    await runCommand(`systemctl ${action} ${service}`, sshTarget);
  },

  // Journal
  getJournalLogs: async (limit = 200, unit?: string, sshTarget?: SSHHost | null): Promise<LogEntry[]> => {
    const unitArg = unit ? ` -u ${unit}` : "";
    const stdout = await runCommand(
      `journalctl -n ${limit}${unitArg} --no-pager -o json`,
      sshTarget,
    );
    return stdout
      .split("\n")
      .filter((line) => line.trim())
      .map((line) => {
        try {
          return JSON.parse(line) as Record<string, string | number>;
        } catch {
          return null;
        }
      })
      .filter((entry): entry is Record<string, string | number> => Boolean(entry?.MESSAGE))
      .map((entry, index) => {
        const priority = Number(entry.PRIORITY ?? 6);
        const timestamp = String(entry.__REALTIME_TIMESTAMP ?? "");
        return {
          id: `${timestamp || "journal"}-${index}`,
          timestamp: timestamp ? new Date(Number(timestamp) / 1000) : new Date(),
          level: (priority <= 2 ? "critical" : priority === 3 ? "error" : priority === 4 ? "warn" : priority <= 6 ? "info" : "debug") as LogEntry["level"],
          source: String(entry.SYSLOG_IDENTIFIER ?? entry._SYSTEMD_UNIT ?? "journal"),
          message: String(entry.MESSAGE ?? ""),
        };
      });
  },

  // Metrics
  getSystemMetrics: async (sshTarget?: SSHHost | null) => {
    if (!sshTarget) {
      const m = await invoke<RawSystemMetrics>("get_system_metrics");
      return {
        cpu: m.cpu, memory: m.memory,
        memoryTotal: m.memory_total, memoryUsed: m.memory_used,
        diskRead: 0, diskWrite: 0, netIn: 0, netOut: 0,
        loadAvg: m.load_avg as [number, number, number],
        uptime: m.uptime, hostname: m.hostname,
        swapTotal: m.swap_total, swapUsed: m.swap_used,
        topProcesses: m.top_processes,
      };
    }

    const stdout = await runCommand(
      [
        "hostname=$(hostname 2>/dev/null || echo unknown)",
        "uptime=$(uptime -p 2>/dev/null | sed 's/^up //' || echo unknown)",
        "cpu=$(LANG=C top -bn1 | awk '/Cpu\\(s\\)|%Cpu/ {for (i=1; i<=NF; i++) if ($i ~ /id,?/) {gsub(\",\", \"\", $(i-1)); printf \"%.1f\", 100-$(i-1); exit}}')",
        "mem_total=$(free -m | awk '/^Mem:/ {print $2}')",
        "mem_used=$(free -m | awk '/^Mem:/ {print $3}')",
        "swap_total=$(free -m | awk '/^Swap:/ {print $2}')",
        "swap_used=$(free -m | awk '/^Swap:/ {print $3}')",
        "load=$(awk '{print $1\" \"$2\" \"$3}' /proc/loadavg)",
        "printf 'HOSTNAME=%s\\nUPTIME=%s\\nCPU=%s\\nMEM_TOTAL=%s\\nMEM_USED=%s\\nSWAP_TOTAL=%s\\nSWAP_USED=%s\\nLOAD=%s\\n__TOP__\\n' \"$hostname\" \"$uptime\" \"$cpu\" \"$mem_total\" \"$mem_used\" \"$swap_total\" \"$swap_used\" \"$load\"",
        "ps -eo pid=,comm=,%cpu=,rss=,state= --sort=-%cpu | head -n 12",
      ].join("; "),
      sshTarget,
    );

    const [metaBlock, topBlock = ""] = stdout.split("__TOP__\n");
    const values = parseMetricLineMap(metaBlock);
    const memoryTotal = Number(values.MEM_TOTAL || 0);
    const memoryUsed = Number(values.MEM_USED || 0);
    const topProcesses = topBlock
      .split("\n")
      .filter((line) => line.trim())
      .map((line) => {
        const parts = line.trim().split(/\s+/);
        const [pid = "", name = "", cpu = "0", memory = "0", status = "unknown"] = parts;
        return { pid, name, cpu: Number(cpu), memory: Number(memory), status: status.toLowerCase() };
      });

    return {
      cpu: Number(values.CPU || 0),
      memory: memoryTotal > 0 ? (memoryUsed / memoryTotal) * 100 : 0,
      memoryTotal,
      memoryUsed,
      diskRead: 0,
      diskWrite: 0,
      netIn: 0,
      netOut: 0,
      loadAvg: parseLoadAverage(values.LOAD || "0 0 0"),
      uptime: values.UPTIME || "unknown",
      hostname: values.HOSTNAME || sshTarget.host,
      swapTotal: Number(values.SWAP_TOTAL || 0),
      swapUsed: Number(values.SWAP_USED || 0),
      topProcesses,
    };
  },
};

function shellEscape(value: string) {
  return `'${value.replace(/'/g, `'\"'\"'`)}'`;
}
