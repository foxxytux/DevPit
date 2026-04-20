use portable_pty::{native_pty_system, CommandBuilder, PtySize};
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    env,
    fs,
    io::{Read, Write},
    path::{Path, PathBuf},
    process::Command,
    sync::Mutex,
};
use sysinfo::System;
use tauri::{AppHandle, Emitter};
use uuid::Uuid;

// ── PTY ──────────────────────────────────────────────────────────────────────

struct PtySession {
    writer: Box<dyn Write + Send>,
    master: Box<dyn portable_pty::MasterPty + Send>,
}

#[derive(Default)]
pub struct PtyState(pub Mutex<HashMap<String, PtySession>>);

// ── Persistent types ──────────────────────────────────────────────────────────

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct FileEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub size: u64,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct SSHHost {
    pub id: String,
    pub label: String,
    pub host: String,
    pub port: u16,
    pub user: String,
    pub identity_file: Option<String>,
    pub group: Option<String>,
    pub is_favorite: bool,
    pub last_connected: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct IntegrationsConfig {
    pub github: Vec<GitHubIntegration>,
    pub gitlab: Vec<GitLabIntegration>,
    pub jenkins: Vec<JenkinsIntegration>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct GitHubIntegration {
    pub id: String,
    pub label: String,
    pub owner: String,
    pub repo: String,
    pub token: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct GitLabIntegration {
    pub id: String,
    pub label: String,
    pub base_url: String,
    pub project_id: String,
    pub token: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct JenkinsIntegration {
    pub id: String,
    pub label: String,
    pub url: String,
    pub user: String,
    pub token: String,
}

fn default_editor_split_view_enabled() -> bool {
    false
}

fn default_editor_active_pane() -> String {
    "primary".to_string()
}

fn default_editor_split_layout() -> [f64; 2] {
    [50.0, 50.0]
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceEditorState {
    pub tabs: Vec<WorkspaceEditorTab>,
    pub active_tab_id: Option<String>,
    #[serde(default = "default_editor_split_view_enabled")]
    pub split_view_enabled: bool,
    #[serde(default = "default_editor_active_pane")]
    pub active_pane: String,
    pub primary_pane_tab_id: Option<String>,
    pub secondary_pane_tab_id: Option<String>,
    #[serde(default = "default_editor_split_layout")]
    pub split_layout: [f64; 2],
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceEditorTab {
    pub id: String,
    pub name: String,
    pub path: Option<String>,
    pub content: String,
    pub language: String,
    pub is_dirty: bool,
    pub is_remote: bool,
    pub remote_host: Option<String>,
}

fn default_zoom_level() -> f64 {
    1.0
}

fn default_right_sidebar_open() -> bool {
    true
}

fn default_right_sidebar_section_open() -> bool {
    true
}

fn default_right_sidebar_width() -> u32 {
    360
}

fn default_right_sidebar_explorer_height() -> u32 {
    320
}

fn default_editor_diagnostics_open() -> bool {
    true
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceUiState {
    pub active_view: String,
    pub active_host_id: Option<String>,
    pub sidebar_width: u32,
    pub bottom_panel_height: u32,
    pub bottom_panel_open: bool,
    pub bottom_panel_tab: String,
    pub sidebar_collapsed: bool,
    #[serde(default = "default_right_sidebar_open")]
    pub right_sidebar_open: bool,
    #[serde(default = "default_right_sidebar_section_open")]
    pub right_sidebar_explorer_open: bool,
    #[serde(default = "default_right_sidebar_section_open")]
    pub right_sidebar_terminal_open: bool,
    #[serde(default = "default_right_sidebar_width")]
    pub right_sidebar_width: u32,
    #[serde(default = "default_right_sidebar_explorer_height")]
    pub right_sidebar_explorer_height: u32,
    #[serde(default = "default_editor_diagnostics_open")]
    pub editor_diagnostics_open: bool,
    #[serde(default = "default_zoom_level")]
    pub zoom_level: f64,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceFileBrowserState {
    pub mode: String,
    pub local_cwd: String,
    pub remote_host_id: Option<String>,
    pub remote_cwd: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceState {
    pub editor: WorkspaceEditorState,
    pub ui: WorkspaceUiState,
    pub file_browser: WorkspaceFileBrowserState,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DevOpsAuditEntry {
    pub id: String,
    pub kind: String,
    pub title: String,
    pub detail: String,
    pub status: String,
    pub created_at: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct DevOpsWorkspace {
    pub notes: String,
    pub audit_log: Vec<DevOpsAuditEntry>,
}

// ── Other command types ───────────────────────────────────────────────────────

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct CommandResult {
    pub stdout: String,
    pub stderr: String,
    pub exit_code: i32,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ValidationIssue {
    pub level: String,
    pub message: String,
    pub line: Option<u32>,
    pub column: Option<u32>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct DockerContainerInfo {
    pub id: String,
    pub name: String,
    pub image: String,
    pub status: String,
    pub ports: String,
    pub created: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct DockerImageInfo {
    pub id: String,
    pub repository: String,
    pub tag: String,
    pub size: String,
    pub created: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct SystemdServiceInfo {
    pub name: String,
    pub description: String,
    pub status: String,
    pub sub_state: String,
    pub load_state: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct LogEntry {
    pub id: String,
    pub timestamp: String,
    pub level: String,
    pub source: String,
    pub message: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct ProcessInfo {
    pub pid: String,
    pub name: String,
    pub cpu: f32,
    pub memory: u64,
    pub status: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct SystemMetrics {
    pub hostname: String,
    pub uptime: String,
    pub cpu: f32,
    pub memory: f32,
    pub memory_total: u64,
    pub memory_used: u64,
    pub swap_total: u64,
    pub swap_used: u64,
    pub load_avg: [f64; 3],
    pub top_processes: Vec<ProcessInfo>,
}

// ── Path helpers ──────────────────────────────────────────────────────────────

fn app_config_dir() -> Result<PathBuf, String> {
    let home = env::var("HOME")
        .or_else(|_| env::var("USERPROFILE"))
        .map_err(|_| "Could not resolve home directory".to_string())?;
    let path = Path::new(&home).join(".config").join("devpit");
    fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    Ok(path)
}

fn ssh_hosts_file() -> Result<PathBuf, String> {
    Ok(app_config_dir()?.join("ssh-hosts.json"))
}

fn integrations_config_file() -> Result<PathBuf, String> {
    Ok(app_config_dir()?.join("integrations.json"))
}

fn workspace_state_file() -> Result<PathBuf, String> {
    Ok(app_config_dir()?.join("workspace.json"))
}

fn devops_workspace_file() -> Result<PathBuf, String> {
    Ok(app_config_dir()?.join("devops-workspace.json"))
}

fn shell_path() -> String {
    env::var("SHELL").unwrap_or_else(|_| "/bin/sh".to_string())
}

fn posix_shell_path() -> String {
    if cfg!(windows) {
        shell_path()
    } else {
        "/bin/sh".to_string()
    }
}

fn shell_single_quote(value: &str) -> String {
    format!("'{}'", value.replace('\'', "'\"'\"'"))
}

fn parse_docker_status(raw: &str) -> String {
    let lower = raw.to_lowercase();
    if lower.contains("up") { "running".into() }
    else if lower.contains("paused") { "paused".into() }
    else if lower.contains("restarting") { "restarting".into() }
    else if lower.contains("exited") { "exited".into() }
    else { "stopped".into() }
}

fn log_level_from_priority(priority: i64) -> String {
    match priority {
        0 | 1 | 2 => "critical",
        3 => "error",
        4 => "warn",
        5 | 6 => "info",
        _ => "debug",
    }
    .to_string()
}

// ── PTY commands ──────────────────────────────────────────────────────────────

#[tauri::command]
fn pty_create(
    id: String,
    is_ssh: bool,
    ssh_user: Option<String>,
    ssh_host_addr: Option<String>,
    ssh_port: Option<u16>,
    ssh_key: Option<String>,
    cwd: Option<String>,
    rows: Option<u16>,
    cols: Option<u16>,
    pty_state: tauri::State<'_, PtyState>,
    app: AppHandle,
) -> Result<(), String> {
    let pty_system = native_pty_system();
    let pair = pty_system
        .openpty(PtySize {
            rows: rows.unwrap_or(24),
            cols: cols.unwrap_or(120),
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|e| e.to_string())?;

    let cmd = if is_ssh {
        let host = ssh_host_addr.ok_or("SSH host required")?;
        let port = ssh_port.unwrap_or(22);
        let user = ssh_user.ok_or("SSH user required")?;
        let mut c = CommandBuilder::new("ssh");
        c.env("TERM", "xterm-256color");
        c.env("COLORTERM", "truecolor");
        if let Some(key) = ssh_key {
            c.arg("-i");
            c.arg(key);
        }
        c.arg("-p");
        c.arg(port.to_string());
        c.arg("-tt");
        c.arg("-o");
        c.arg("StrictHostKeyChecking=accept-new");
        c.arg("-o");
        c.arg("ConnectTimeout=15");
        c.arg(format!("{}@{}", user, host));
        c
    } else {
        let shell = shell_path();
        let mut c = CommandBuilder::new(&shell);
        c.env("TERM", "xterm-256color");
        c.env("COLORTERM", "truecolor");
        if let Some(dir) = &cwd {
            c.cwd(dir);
        }
        c
    };

    let _child = pair.slave.spawn_command(cmd).map_err(|e| e.to_string())?;

    let writer = pair.master.take_writer().map_err(|e| e.to_string())?;
    let mut reader = pair.master.try_clone_reader().map_err(|e| e.to_string())?;

    {
        let mut sessions = pty_state.0.lock().map_err(|e| e.to_string())?;
        sessions.insert(id.clone(), PtySession { writer, master: pair.master });
    }

    let app_clone = app.clone();
    let session_id = id.clone();
    std::thread::spawn(move || {
        let mut buf = vec![0u8; 4096];
        loop {
            match reader.read(&mut buf) {
                Ok(0) => break,
                Ok(n) => {
                    let data = buf[..n].to_vec();
                    let _ = app_clone.emit(&format!("pty-data-{}", session_id), data);
                }
                Err(_) => break,
            }
        }
        let _ = app_clone.emit(&format!("pty-exit-{}", session_id), ());
    });

    Ok(())
}

#[tauri::command]
fn pty_write(id: String, data: Vec<u8>, pty_state: tauri::State<'_, PtyState>) -> Result<(), String> {
    let mut sessions = pty_state.0.lock().map_err(|e| e.to_string())?;
    if let Some(session) = sessions.get_mut(&id) {
        session.writer.write_all(&data).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn pty_resize(id: String, rows: u16, cols: u16, pty_state: tauri::State<'_, PtyState>) -> Result<(), String> {
    let sessions = pty_state.0.lock().map_err(|e| e.to_string())?;
    if let Some(session) = sessions.get(&id) {
        session
            .master
            .resize(PtySize { rows, cols, pixel_width: 0, pixel_height: 0 })
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn pty_close(id: String, pty_state: tauri::State<'_, PtyState>) -> Result<(), String> {
    let mut sessions = pty_state.0.lock().map_err(|e| e.to_string())?;
    sessions.remove(&id);
    Ok(())
}

// ── File system ───────────────────────────────────────────────────────────────

#[tauri::command]
async fn list_directory(path: String) -> Result<Vec<FileEntry>, String> {
    let entries = fs::read_dir(&path).map_err(|e| format!("{}: {}", path, e))?;
    let mut result = Vec::new();
    for entry in entries.flatten() {
        if let Ok(metadata) = entry.metadata() {
            result.push(FileEntry {
                name: entry.file_name().to_string_lossy().to_string(),
                path: entry.path().to_string_lossy().to_string(),
                is_dir: metadata.is_dir(),
                size: metadata.len(),
            });
        }
    }
    result.sort_by(|a, b| b.is_dir.cmp(&a.is_dir).then(a.name.to_lowercase().cmp(&b.name.to_lowercase())));
    Ok(result)
}

#[tauri::command]
async fn list_remote_directory(
    ssh_user: String,
    ssh_host_addr: String,
    ssh_port: Option<u16>,
    ssh_key: Option<String>,
    path: String,
) -> Result<Vec<FileEntry>, String> {
    let port = ssh_port.unwrap_or(22);
    let mut cmd = Command::new("ssh");
    if let Some(key) = &ssh_key {
        cmd.arg("-i").arg(key);
    }
    cmd.arg("-p").arg(port.to_string())
        .arg("-o").arg("StrictHostKeyChecking=accept-new")
        .arg("-o").arg("ConnectTimeout=10")
        .arg("-o").arg("BatchMode=yes")
        .arg(format!("{}@{}", ssh_user, ssh_host_addr))
        .arg(format!("ls -1ap \"{}\" 2>&1", path));

    let output = cmd.output().map_err(|e| e.to_string())?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let base = path.trim_end_matches('/');
    let entries = stdout
        .lines()
        .filter(|line| !line.is_empty() && *line != "./" && *line != "../")
        .map(|line| {
            let is_dir = line.ends_with('/');
            let name = line.trim_end_matches('/').to_string();
            FileEntry {
                path: format!("{}/{}", base, name),
                name,
                is_dir,
                size: 0,
            }
        })
        .collect();

    Ok(entries)
}

#[tauri::command]
async fn read_file(path: String) -> Result<String, String> {
    fs::read_to_string(&path).map_err(|e| format!("{}: {}", path, e))
}

#[tauri::command]
async fn write_file(path: String, content: String) -> Result<(), String> {
    fs::write(&path, content).map_err(|e| format!("{}: {}", path, e))
}

#[tauri::command]
async fn get_home_dir() -> Result<String, String> {
    env::var("HOME")
        .or_else(|_| env::var("USERPROFILE"))
        .map_err(|_| "Could not resolve home directory".to_string())
}

// ── SSH hosts ─────────────────────────────────────────────────────────────────

#[tauri::command]
async fn load_ssh_hosts() -> Result<Vec<SSHHost>, String> {
    let path = ssh_hosts_file()?;
    if !path.exists() { return Ok(vec![]); }
    let content = fs::read_to_string(path).map_err(|e| e.to_string())?;
    serde_json::from_str(&content).map_err(|e| e.to_string())
}

#[tauri::command]
async fn save_ssh_hosts(hosts: Vec<SSHHost>) -> Result<(), String> {
    let path = ssh_hosts_file()?;
    let content = serde_json::to_string_pretty(&hosts).map_err(|e| e.to_string())?;
    fs::write(path, content).map_err(|e| e.to_string())
}

// ── Integrations ──────────────────────────────────────────────────────────────

#[tauri::command]
async fn load_integrations_config() -> Result<IntegrationsConfig, String> {
    let path = integrations_config_file()?;
    if !path.exists() { return Ok(IntegrationsConfig::default()); }
    let content = fs::read_to_string(path).map_err(|e| e.to_string())?;
    serde_json::from_str(&content).map_err(|e| e.to_string())
}

#[tauri::command]
async fn save_integrations_config(config: IntegrationsConfig) -> Result<(), String> {
    let path = integrations_config_file()?;
    let content = serde_json::to_string_pretty(&config).map_err(|e| e.to_string())?;
    fs::write(path, content).map_err(|e| e.to_string())
}

#[tauri::command]
async fn load_workspace_state() -> Result<Option<WorkspaceState>, String> {
    let path = workspace_state_file()?;
    if !path.exists() {
        return Ok(None);
    }
    let content = fs::read_to_string(path).map_err(|e| e.to_string())?;
    let state = serde_json::from_str(&content).map_err(|e| e.to_string())?;
    Ok(Some(state))
}

#[tauri::command]
async fn save_workspace_state(state: WorkspaceState) -> Result<(), String> {
    let path = workspace_state_file()?;
    let content = serde_json::to_string_pretty(&state).map_err(|e| e.to_string())?;
    fs::write(path, content).map_err(|e| e.to_string())
}

#[tauri::command]
async fn load_devops_workspace() -> Result<Option<DevOpsWorkspace>, String> {
    let path = devops_workspace_file()?;
    if !path.exists() {
        return Ok(None);
    }
    let content = fs::read_to_string(path).map_err(|e| e.to_string())?;
    let workspace = serde_json::from_str(&content).map_err(|e| e.to_string())?;
    Ok(Some(workspace))
}

#[tauri::command]
async fn save_devops_workspace(workspace: DevOpsWorkspace) -> Result<(), String> {
    let path = devops_workspace_file()?;
    let content = serde_json::to_string_pretty(&workspace).map_err(|e| e.to_string())?;
    fs::write(path, content).map_err(|e| e.to_string())
}

// ── Shell command runner ──────────────────────────────────────────────────────

#[tauri::command]
async fn run_shell_command(
    command_line: String,
    cwd: Option<String>,
    ssh_target: Option<SSHHost>,
) -> Result<CommandResult, String> {
    let output = if let Some(target) = ssh_target {
        let mut cmd = Command::new("ssh");
        if let Some(identity_file) = &target.identity_file {
            cmd.arg("-i").arg(identity_file);
        }
        let remote_command = format!("{} -lc {}", posix_shell_path(), shell_single_quote(&command_line));
        cmd.arg("-p").arg(target.port.to_string())
            .arg("-o").arg("StrictHostKeyChecking=accept-new")
            .arg("-o").arg("ConnectTimeout=10")
            .arg(format!("{}@{}", target.user, target.host))
            .arg(remote_command);
        cmd.output().map_err(|e| e.to_string())?
    } else {
        let mut cmd = Command::new(posix_shell_path());
        cmd.arg("-lc").arg(command_line);
        if let Some(dir) = cwd {
            cmd.current_dir(dir);
        }
        cmd.output().map_err(|e| e.to_string())?
    };

    Ok(CommandResult {
        stdout: String::from_utf8_lossy(&output.stdout).to_string(),
        stderr: String::from_utf8_lossy(&output.stderr).to_string(),
        exit_code: output.status.code().unwrap_or(-1),
    })
}

fn parse_line_col(stderr: &str) -> (Option<u32>, Option<u32>) {
    let digits: Vec<u32> = stderr
        .split(|c: char| !c.is_ascii_digit())
        .filter_map(|part| part.parse::<u32>().ok())
        .collect();
    (digits.first().copied(), digits.get(1).copied())
}

fn validate_ini_like(content: &str) -> Vec<ValidationIssue> {
    let mut issues = Vec::new();
    for (index, raw_line) in content.lines().enumerate() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with('#') || line.starts_with(';') {
            continue;
        }
        if line.starts_with('[') && line.ends_with(']') {
            continue;
        }
        if !line.contains('=') {
            issues.push(ValidationIssue {
                level: "error".to_string(),
                message: "Expected key=value entry".to_string(),
                line: Some(index as u32 + 1),
                column: Some(1),
            });
        }
    }
    issues
}

#[tauri::command]
async fn validate_buffer(path: Option<String>, content: String) -> Result<Vec<ValidationIssue>, String> {
    let Some(path) = path else {
        return Ok(Vec::new());
    };

    let lower = path.to_lowercase();

    if lower.ends_with(".json") {
        return Ok(match serde_json::from_str::<serde_json::Value>(&content) {
            Ok(_) => Vec::new(),
            Err(error) => vec![ValidationIssue {
                level: "error".to_string(),
                message: error.to_string(),
                line: Some(error.line() as u32),
                column: Some(error.column() as u32),
            }],
        });
    }

    if lower.ends_with(".ini") || lower.ends_with(".conf") || lower.ends_with(".cfg") || lower.ends_with(".env") {
        return Ok(validate_ini_like(&content));
    }

    let ext = Path::new(&path)
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or_default()
        .to_lowercase();

    let temp_path = env::temp_dir().join(format!("devpit-validate-{}-{}", Uuid::new_v4(), Path::new(&path).file_name().and_then(|v| v.to_str()).unwrap_or("buffer")));
    fs::write(&temp_path, content).map_err(|e| e.to_string())?;

    let output = if ext == "toml" {
        Command::new("python3")
            .arg("-c")
            .arg("import pathlib, sys, tomllib; tomllib.loads(pathlib.Path(sys.argv[1]).read_text())")
            .arg(&temp_path)
            .output()
    } else if ext == "py" {
        Command::new("python3")
            .arg("-m")
            .arg("py_compile")
            .arg(&temp_path)
            .output()
    } else if matches!(ext.as_str(), "sh" | "bash" | "zsh") || lower.ends_with(".envrc") {
        Command::new("bash")
            .arg("-n")
            .arg(&temp_path)
            .output()
    } else if matches!(ext.as_str(), "js" | "cjs" | "mjs") {
        Command::new("node")
            .arg("--check")
            .arg(&temp_path)
            .output()
    } else {
        let _ = fs::remove_file(&temp_path);
        return Ok(Vec::new());
    };

    let result = match output {
        Ok(output) if output.status.success() => Vec::new(),
        Ok(output) => {
            let stderr = String::from_utf8_lossy(&output.stderr).to_string();
            let stdout = String::from_utf8_lossy(&output.stdout).to_string();
            let combined = if stderr.trim().is_empty() { stdout } else { stderr };
            let (line, column) = parse_line_col(&combined);
            vec![ValidationIssue {
                level: "error".to_string(),
                message: combined.trim().to_string(),
                line,
                column,
            }]
        }
        Err(error) => vec![ValidationIssue {
            level: "error".to_string(),
            message: error.to_string(),
            line: None,
            column: None,
        }],
    };

    let _ = fs::remove_file(&temp_path);
    Ok(result)
}

// ── Docker ────────────────────────────────────────────────────────────────────

#[tauri::command]
async fn list_docker_containers() -> Result<Vec<DockerContainerInfo>, String> {
    let output = Command::new("docker")
        .args(["ps", "-a", "--format", "{{json .}}"])
        .output()
        .map_err(|e| e.to_string())?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    let mut containers = Vec::new();
    for line in String::from_utf8_lossy(&output.stdout).lines().filter(|l| !l.trim().is_empty()) {
        let value: serde_json::Value = serde_json::from_str(line).map_err(|e| e.to_string())?;
        containers.push(DockerContainerInfo {
            id: value["ID"].as_str().unwrap_or_default().to_string(),
            name: value["Names"].as_str().unwrap_or_default().to_string(),
            image: value["Image"].as_str().unwrap_or_default().to_string(),
            status: parse_docker_status(value["Status"].as_str().unwrap_or_default()),
            ports: value["Ports"].as_str().unwrap_or_default().to_string(),
            created: value["RunningFor"].as_str().unwrap_or_default().to_string(),
        });
    }
    Ok(containers)
}

#[tauri::command]
async fn list_docker_images() -> Result<Vec<DockerImageInfo>, String> {
    let output = Command::new("docker")
        .args(["images", "--format", "{{json .}}"])
        .output()
        .map_err(|e| e.to_string())?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    let mut images = Vec::new();
    for line in String::from_utf8_lossy(&output.stdout).lines().filter(|l| !l.trim().is_empty()) {
        let value: serde_json::Value = serde_json::from_str(line).map_err(|e| e.to_string())?;
        images.push(DockerImageInfo {
            id: value["ID"].as_str().unwrap_or_default().to_string(),
            repository: value["Repository"].as_str().unwrap_or_default().to_string(),
            tag: value["Tag"].as_str().unwrap_or_default().to_string(),
            size: value["Size"].as_str().unwrap_or_default().to_string(),
            created: value["CreatedSince"].as_str().unwrap_or_default().to_string(),
        });
    }
    Ok(images)
}

#[tauri::command]
async fn docker_action(container_id: String, action: String) -> Result<CommandResult, String> {
    let output = Command::new("docker")
        .args([action.as_str(), container_id.as_str()])
        .output()
        .map_err(|e| e.to_string())?;
    Ok(CommandResult {
        stdout: String::from_utf8_lossy(&output.stdout).to_string(),
        stderr: String::from_utf8_lossy(&output.stderr).to_string(),
        exit_code: output.status.code().unwrap_or(-1),
    })
}

#[tauri::command]
async fn docker_logs(container_id: String, tail: Option<u32>) -> Result<String, String> {
    let tail_count = tail.unwrap_or(200).to_string();
    let output = Command::new("docker")
        .args(["logs", "--tail", &tail_count, &container_id])
        .output()
        .map_err(|e| e.to_string())?;
    let stdout = String::from_utf8_lossy(&output.stdout).to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).to_string();
    Ok(format!("{}{}", stdout, stderr))
}

// ── Systemd ───────────────────────────────────────────────────────────────────

#[tauri::command]
async fn list_systemd_services() -> Result<Vec<SystemdServiceInfo>, String> {
    let output = Command::new("systemctl")
        .args(["list-units", "--type=service", "--all", "--plain", "--no-legend", "--no-pager"])
        .output()
        .map_err(|e| e.to_string())?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    let services = String::from_utf8_lossy(&output.stdout)
        .lines()
        .filter(|line| !line.trim().is_empty())
        .filter_map(|line| {
            let mut parts = line.split_whitespace();
            let name = parts.next()?.to_string();
            let load_state = parts.next()?.to_string();
            let status = parts.next()?.to_string();
            let sub_state = parts.next()?.to_string();
            let description = parts.collect::<Vec<_>>().join(" ");
            Some(SystemdServiceInfo { name, description, status, sub_state, load_state })
        })
        .collect();
    Ok(services)
}

#[tauri::command]
async fn systemd_action(service: String, action: String) -> Result<CommandResult, String> {
    let output = Command::new("systemctl")
        .args([action.as_str(), service.as_str()])
        .output()
        .map_err(|e| e.to_string())?;
    Ok(CommandResult {
        stdout: String::from_utf8_lossy(&output.stdout).to_string(),
        stderr: String::from_utf8_lossy(&output.stderr).to_string(),
        exit_code: output.status.code().unwrap_or(-1),
    })
}

// ── Journal ───────────────────────────────────────────────────────────────────

#[tauri::command]
async fn get_journal_logs(limit: Option<u32>, unit: Option<String>) -> Result<Vec<LogEntry>, String> {
    let mut cmd = Command::new("journalctl");
    cmd.arg("-n").arg(limit.unwrap_or(200).to_string())
        .arg("--no-pager")
        .arg("-o").arg("json");
    if let Some(unit_name) = unit {
        cmd.arg("-u").arg(unit_name);
    }
    let output = cmd.output().map_err(|e| e.to_string())?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    let mut entries = Vec::new();
    for line in String::from_utf8_lossy(&output.stdout).lines().filter(|l| !l.trim().is_empty()) {
        let value: serde_json::Value = match serde_json::from_str(line) {
            Ok(v) => v,
            Err(_) => continue,
        };
        let message = value["MESSAGE"].as_str().unwrap_or("").to_string();
        if message.is_empty() { continue; }
        let priority = value["PRIORITY"]
            .as_str().and_then(|p| p.parse::<i64>().ok())
            .or_else(|| value["PRIORITY"].as_i64())
            .unwrap_or(6);
        let source = value["SYSLOG_IDENTIFIER"].as_str()
            .or_else(|| value["_SYSTEMD_UNIT"].as_str())
            .unwrap_or("journal").to_string();
        let timestamp = value["__REALTIME_TIMESTAMP"].as_str()
            .map(|s| s.to_string()).unwrap_or_default();
        entries.push(LogEntry {
            id: Uuid::new_v4().to_string(),
            timestamp,
            level: log_level_from_priority(priority),
            source,
            message,
        });
    }
    Ok(entries)
}

// ── System metrics ────────────────────────────────────────────────────────────

#[tauri::command]
async fn get_system_metrics() -> Result<SystemMetrics, String> {
    let mut sys = System::new_all();
    sys.refresh_all();
    let load = System::load_average();

    let mut processes: Vec<ProcessInfo> = sys.processes().values().map(|p| ProcessInfo {
        pid: p.pid().to_string(),
        name: p.name().to_string_lossy().to_string(),
        cpu: p.cpu_usage(),
        memory: p.memory(),
        status: format!("{:?}", p.status()).to_lowercase(),
    }).collect();
    processes.sort_by(|a, b| b.cpu.partial_cmp(&a.cpu).unwrap_or(std::cmp::Ordering::Equal));
    processes.truncate(12);

    let total_memory = sys.total_memory() / 1024 / 1024;
    let used_memory = sys.used_memory() / 1024 / 1024;

    Ok(SystemMetrics {
        hostname: System::host_name().unwrap_or_else(|| "unknown".to_string()),
        uptime: format_uptime(System::uptime()),
        cpu: sys.global_cpu_usage(),
        memory: if total_memory > 0 { (used_memory as f32 / total_memory as f32) * 100.0 } else { 0.0 },
        memory_total: total_memory,
        memory_used: used_memory,
        swap_total: sys.total_swap() / 1024 / 1024,
        swap_used: sys.used_swap() / 1024 / 1024,
        load_avg: [load.one, load.five, load.fifteen],
        top_processes: processes,
    })
}

fn format_uptime(secs: u64) -> String {
    let days = secs / 86400;
    let hours = (secs % 86400) / 3600;
    let minutes = (secs % 3600) / 60;
    if days > 0 { format!("{}d {}h {}m", days, hours, minutes) }
    else if hours > 0 { format!("{}h {}m", hours, minutes) }
    else { format!("{}m", minutes) }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_docker_status_from_common_states() {
        assert_eq!(parse_docker_status("Up 3 hours"), "running");
        assert_eq!(parse_docker_status("Paused"), "paused");
        assert_eq!(parse_docker_status("Restarting (1)"), "restarting");
        assert_eq!(parse_docker_status("Exited (0)"), "exited");
        assert_eq!(parse_docker_status("Created"), "stopped");
    }

    #[test]
    fn formats_uptime_compactly() {
        assert_eq!(format_uptime(65), "1m");
        assert_eq!(format_uptime(3661), "1h 1m");
        assert_eq!(format_uptime(90061), "1d 1h 1m");
    }

    #[test]
    fn maps_log_priorities_to_levels() {
        assert_eq!(log_level_from_priority(2), "critical");
        assert_eq!(log_level_from_priority(3), "error");
        assert_eq!(log_level_from_priority(4), "warn");
        assert_eq!(log_level_from_priority(6), "info");
        assert_eq!(log_level_from_priority(7), "debug");
    }
}

// ── Entry point ───────────────────────────────────────────────────────────────

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(PtyState::default())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            pty_create,
            pty_write,
            pty_resize,
            pty_close,
            list_directory,
            list_remote_directory,
            read_file,
            write_file,
            get_home_dir,
            load_ssh_hosts,
            save_ssh_hosts,
            load_integrations_config,
            save_integrations_config,
            load_workspace_state,
            save_workspace_state,
            load_devops_workspace,
            save_devops_workspace,
            run_shell_command,
            list_docker_containers,
            list_docker_images,
            docker_action,
            docker_logs,
            list_systemd_services,
            systemd_action,
            get_journal_logs,
            get_system_metrics,
            validate_buffer,
        ])
        .run(tauri::generate_context!())
        .expect("error while running DevPit");
}
