import React, { useCallback, useEffect, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import { Panel, Group as PanelGroup, Separator as PanelResizeHandle } from "react-resizable-panels";
import { useEditorStore, type EditorPaneId } from "@/store/editorStore";
import { cn, languageFromPath } from "@/lib/utils";
import { AlertCircle, ChevronDown, ChevronUp, Circle, Columns2, FolderOpen, Plus, Save, X } from "lucide-react";
import { backend, type ValidationIssue } from "@/lib/backend";
import { useUIStore } from "@/store/uiStore";

const MONACO_THEME = {
  base: "vs-dark" as const,
  inherit: true,
  rules: [
    { token: "", foreground: "cdd6f0", background: "0d0f12" },
    { token: "comment", foreground: "4a5568", fontStyle: "italic" },
    { token: "keyword", foreground: "7aa2f7" },
    { token: "string", foreground: "9ece6a" },
    { token: "number", foreground: "ff9e64" },
    { token: "type", foreground: "2ac3de" },
    { token: "variable", foreground: "cdd6f0" },
    { token: "function", foreground: "7aa2f7" },
    { token: "operator", foreground: "89ddff" },
    { token: "tag", foreground: "f7768e" },
    { token: "attribute.name", foreground: "7aa2f7" },
    { token: "attribute.value", foreground: "9ece6a" },
  ],
  colors: {
    "editor.background": "#0d0f12",
    "editor.foreground": "#cdd6f0",
    "editor.lineHighlightBackground": "#131619",
    "editor.selectionBackground": "#1c3a5e",
    "editor.inactiveSelectionBackground": "#162233",
    "editorLineNumber.foreground": "#2d3748",
    "editorLineNumber.activeForeground": "#4a5568",
    "editorCursor.foreground": "#3b82f6",
    "editorIndentGuide.background": "#1e2530",
    "editorIndentGuide.activeBackground": "#2d3748",
    "editorWidget.background": "#131619",
    "editorWidget.border": "#1e2530",
    "editorSuggestWidget.background": "#131619",
    "editorSuggestWidget.border": "#1e2530",
    "editorSuggestWidget.selectedBackground": "#1c3a5e",
    "input.background": "#0d0f12",
    "input.border": "#1e2530",
    "minimap.background": "#0d0f12",
  },
};

function getPaneTitle(paneId: EditorPaneId) {
  return paneId === "primary" ? "Primary" : "Secondary";
}

function tabRank(tab: { accessCount?: number; lastViewedAt?: string; openedAt?: string }) {
  return (tab.accessCount ?? 0) * 1_000_000 + Date.parse(tab.lastViewedAt ?? tab.openedAt ?? "1970-01-01T00:00:00.000Z");
}

function EditorPaneView({ paneId }: { paneId: EditorPaneId }) {
  const {
    tabs,
    splitViewEnabled,
    splitLayout,
    primaryPaneTabId,
    secondaryPaneTabId,
    setPaneTab,
    setSplitLayout,
    openTab,
    closeTab,
    updateContent,
    markSaved,
    updateTab,
  } = useEditorStore();
  const { editorDiagnosticsOpen, toggleEditorDiagnostics } = useUIStore();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showSaveAs, setShowSaveAs] = useState(false);
  const [saveAsPath, setSaveAsPath] = useState("");
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const monacoRef = useRef<any>(null);
  const editorRef = useRef<any>(null);

  const paneTabId = splitViewEnabled && paneId === "secondary" ? secondaryPaneTabId : primaryPaneTabId;
  const activeTab = tabs.find((tab) => tab.id === paneTabId) ?? null;
  const orderedTabs = [...tabs].sort((left, right) => tabRank(right) - tabRank(left));

  const save = useCallback(async (pathOverride?: string) => {
    if (!activeTab) return;
    const targetPath = pathOverride ?? activeTab.path;
    if (!targetPath) {
      setShowSaveAs(true);
      return;
    }

    setSaveError(null);
    setSaving(true);
    try {
      await backend.writeFile(targetPath, activeTab.content);
      if (pathOverride && pathOverride !== activeTab.path) {
        updateTab(activeTab.id, {
          path: targetPath,
          name: targetPath.split("/").filter(Boolean).pop() ?? targetPath,
          language: languageFromPath(targetPath),
        });
      }
      markSaved(activeTab.id);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }, [activeTab, markSaved, updateTab]);

  const commitSaveAs = async () => {
    if (!saveAsPath.trim()) return;
    await save(saveAsPath.trim());
    setShowSaveAs(false);
    setSaveAsPath("");
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [save]);

  useEffect(() => {
    if (!activeTab?.path) {
      setIssues([]);
      if (monacoRef.current && editorRef.current) {
        monacoRef.current.editor.setModelMarkers(editorRef.current.getModel(), "devpit-diagnostics", []);
      }
      return;
    }

    const timeout = window.setTimeout(async () => {
      try {
        const nextIssues = await backend.validateBuffer(activeTab.path, activeTab.content);
        setIssues(nextIssues);
        if (monacoRef.current && editorRef.current) {
          monacoRef.current.editor.setModelMarkers(
            editorRef.current.getModel(),
            "devpit-diagnostics",
            nextIssues.map((issue) => ({
              startLineNumber: issue.line ?? 1,
              startColumn: issue.column ?? 1,
              endLineNumber: issue.line ?? 1,
              endColumn: (issue.column ?? 1) + 1,
              message: issue.message,
              severity: monacoRef.current.MarkerSeverity.Error,
            }))
          );
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        setIssues([{ level: "error", message }]);
      }
    }, 350);

    return () => window.clearTimeout(timeout);
  }, [activeTab?.content, activeTab?.path]);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-[var(--vp-bg)]">
      <div className="flex h-9 items-center justify-between gap-2 border-b border-[var(--vp-border)] bg-[var(--vp-titlebar)] px-2 shrink-0">
        <div className="flex min-w-0 items-center gap-2 overflow-x-auto">
          <span className="rounded border border-[var(--vp-border)] bg-[var(--vp-surface)] px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-[var(--vp-text-muted)]">
            {getPaneTitle(paneId)}
          </span>
          <div className="flex min-w-0 items-end overflow-x-auto">
            {orderedTabs.map((tab) => (
              <div
                key={tab.id}
                onClick={() => setPaneTab(paneId, tab.id)}
                className={cn(
                  "group relative flex h-8 cursor-pointer items-center gap-2 whitespace-nowrap rounded-t-md border border-b-0 px-3 py-1.5 text-[12px] select-none transition-colors",
                  tab.id === paneTabId
                    ? "border-[var(--vp-border)] bg-[var(--vp-bg)] text-[var(--vp-text-primary)]"
                    : "border-transparent bg-[var(--vp-surface)] text-[var(--vp-text-muted)] hover:bg-[var(--vp-surface-elevated)] hover:text-[var(--vp-text-secondary)]"
                )}
              >
                {tab.id === paneTabId && (
                  <span className="absolute inset-x-0 top-0 h-[2px] rounded-t-md bg-[var(--vp-accent)]" />
                )}
                <span className={cn("text-[10px]", tab.isDirty ? "text-[#e6db74]" : "text-[var(--vp-text-dim)]")}>●</span>
                <span className="max-w-48 truncate">{tab.name}</span>
                {tab.path && (
                  <span className="rounded bg-[rgba(255,255,255,0.05)] px-1 py-0.5 text-[9px] text-[var(--vp-text-dim)]">
                    {tab.accessCount ?? 1}
                  </span>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(tab.id);
                  }}
                  className={cn(
                    "flex h-4 w-4 items-center justify-center rounded opacity-0 transition-all hover:bg-[rgba(249,38,114,0.14)] hover:text-[#f92672] group-hover:opacity-100",
                    tab.isDirty && "opacity-100"
                  )}
                >
                  {tab.isDirty ? <Circle size={6} className="fill-[#e6db74] text-[#e6db74]" /> : <X size={10} />}
                </button>
              </div>
            ))}
          </div>
        </div>
        <button
          onClick={() => openTab({ name: "untitled", content: "", path: null })}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-transparent text-[var(--vp-text-muted)] transition-colors hover:border-[var(--vp-border)] hover:bg-[var(--vp-surface)] hover:text-[var(--vp-text-primary)]"
          title="New file (Ctrl+N)"
        >
          <Plus size={13} />
        </button>
      </div>

      {activeTab && (
        <div className="flex items-center gap-2 border-b border-[var(--vp-border-subtle)] bg-[var(--vp-panel)] px-4 py-1.5 shrink-0">
          <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-[var(--vp-text-muted)]">
            {activeTab.path ?? "untitled"}
          </span>
          {saveError && <span className="max-w-xs truncate text-[11px] text-[#f92672]">{saveError}</span>}
          {!activeTab.path && (
            <button
              onClick={() => setShowSaveAs(true)}
              className="flex items-center gap-1 rounded border border-[var(--vp-border)] bg-[var(--vp-surface)] px-2 py-0.5 text-[11px] text-[var(--vp-text-muted)] hover:text-[var(--vp-text-primary)]"
            >
              <FolderOpen size={11} /> Save As
            </button>
          )}
          <button
            onClick={() => void save()}
            disabled={saving || !activeTab.isDirty}
            className="flex items-center gap-1 rounded border border-[var(--vp-border)] bg-[var(--vp-surface)] px-2 py-0.5 text-[11px] text-[var(--vp-text-primary)] transition-colors disabled:opacity-40"
          >
            <Save size={11} /> {saving ? "Saving…" : "Save"}
          </button>
          <span className="font-mono text-[11px] text-[var(--vp-text-dim)]">{activeTab.language}</span>
        </div>
      )}

      {showSaveAs && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="mx-4 w-full max-w-[min(30rem,calc(100vw-2rem))] rounded-xl border border-[var(--vp-border)] bg-[var(--vp-panel)] p-6 shadow-2xl">
            <h3 className="mb-4 text-[14px] font-semibold text-[var(--vp-text-primary)]">Save As</h3>
            <label className="mb-1 block text-[11px] text-[var(--vp-text-muted)]">File path</label>
            <input
              autoFocus
              value={saveAsPath}
              onChange={(e) => setSaveAsPath(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void commitSaveAs();
                if (e.key === "Escape") setShowSaveAs(false);
              }}
              placeholder="/home/user/myfile.yaml"
              className="mb-4 w-full"
            />
            <div className="flex gap-2">
              <button
                onClick={() => void commitSaveAs()}
                disabled={!saveAsPath.trim() || saving}
                className="flex-1 rounded bg-[var(--vp-accent)] px-4 py-2 text-[12px] font-medium text-[#1e1f1c] disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save"}
              </button>
              <button
                onClick={() => {
                  setShowSaveAs(false);
                  setSaveAsPath("");
                }}
                className="rounded border border-[var(--vp-border)] bg-[var(--vp-surface)] px-4 py-2 text-[12px] text-[var(--vp-text-primary)]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="relative h-full min-h-0 flex-1 overflow-hidden">
        {activeTab ? (
          <Editor
            key={`${paneId}-${activeTab.id}`}
            value={activeTab.content}
            language={activeTab.language}
            theme="devpit-dark"
            height="100%"
            onMount={(editor, monaco) => {
              editorRef.current = editor;
              monacoRef.current = monaco;
              monaco.editor.defineTheme("devpit-dark", MONACO_THEME);
              monaco.editor.setTheme("devpit-dark");
              editor.onDidFocusEditorWidget(() => {
                setPaneTab(paneId, activeTab.id);
              });
            }}
            onChange={(val) => updateContent(activeTab.id, val ?? "")}
            options={{
              fontSize: 13,
              fontFamily: '"JetBrains Mono","Fira Code","Cascadia Code","SF Mono",Consolas,monospace',
              fontLigatures: true,
              lineHeight: 20,
              minimap: { enabled: true, scale: 1, showSlider: "mouseover" },
              scrollBeyondLastLine: false,
              wordWrap: "off",
              tabSize: 2,
              insertSpaces: true,
              smoothScrolling: true,
              automaticLayout: true,
              renderLineHighlight: "line",
              bracketPairColorization: { enabled: true },
              guides: { bracketPairs: true, indentation: true },
              quickSuggestions: { other: true, comments: false, strings: true },
              padding: { top: 12, bottom: 12 },
              overviewRulerBorder: false,
              hideCursorInOverviewRuler: true,
              scrollbar: { verticalScrollbarSize: 6, horizontalScrollbarSize: 6, useShadows: false },
            }}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-[#2d3748]">
            <div className="text-center">
              <p className="mb-1 text-base">No file open</p>
              <p className="text-sm text-[#1e2530]">Open a file from the Files view, or press Ctrl+N</p>
            </div>
          </div>
        )}
      </div>

      {activeTab && (
        <div className="border-t border-[#1e2530] bg-[#0a0c0f]">
          <button
            onClick={toggleEditorDiagnostics}
            className="flex h-8 w-full items-center justify-between px-4 text-left"
          >
            <div className="flex items-center gap-2 text-[11px]">
              <AlertCircle size={12} className={issues.length > 0 ? "text-[#f85149]" : "text-[#4a5568]"} />
              <span className={issues.length > 0 ? "text-[#cdd6f0]" : "text-[#4a5568]"}>
                Diagnostics
              </span>
              <span className="text-[#4a5568]">
                {issues.length > 0 ? `${issues.length} error${issues.length === 1 ? "" : "s"}` : "No issues"}
              </span>
            </div>
            {editorDiagnosticsOpen ? <ChevronDown size={12} className="text-[#4a5568]" /> : <ChevronUp size={12} className="text-[#4a5568]" />}
          </button>

          {editorDiagnosticsOpen && (
            <div className="max-h-40 overflow-y-auto border-t border-[#161b22]">
              {issues.length === 0 ? (
                <div className="px-4 py-3 text-[12px] text-[#4a5568]">
                  No syntax issues detected for the current file.
                </div>
              ) : (
                issues.map((issue, index) => (
                  <div key={`${issue.message}-${index}`} className="border-b border-[#161b22] px-4 py-3 last:border-b-0">
                    <div className="mb-1 text-[12px] text-[#f85149]">{issue.message}</div>
                    <div className="text-[11px] text-[#4a5568]">
                      {issue.line ? `Line ${issue.line}` : "General"}{issue.column ? `, Column ${issue.column}` : ""}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function EditorPane() {
  const { splitViewEnabled, splitLayout, setSplitLayout, toggleSplitView, openTab } = useEditorStore();

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0d0f12]">
      <div className="flex h-8 items-center justify-between border-b border-[var(--vp-border)] bg-[var(--vp-titlebar)] px-3 shrink-0">
        <div className="flex items-center gap-2 text-[11px] text-[var(--vp-text-muted)]">
          <Columns2 size={12} className="text-[var(--vp-accent)]" />
          <span className="font-semibold uppercase tracking-wider text-[var(--vp-text-primary)]">Editor Workspace</span>
          <span className="rounded border border-[var(--vp-border)] bg-[var(--vp-surface)] px-1.5 py-0.5 text-[10px] uppercase tracking-wider">
            {splitViewEnabled ? "Split" : "Single"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => openTab({ name: "untitled", content: "", path: null })}
            className="toolbar-button h-6 px-2 text-[10px]"
            title="New file (Ctrl+N)"
          >
            <Plus size={11} /> New
          </button>
          <button onClick={toggleSplitView} className="toolbar-button h-6 px-2 text-[10px]" title="Toggle split editor panes">
            <Columns2 size={11} /> {splitViewEnabled ? "Merge" : "Split"}
          </button>
        </div>
      </div>

      <div className="h-full min-h-0 flex-1 overflow-hidden">
        {splitViewEnabled ? (
          <PanelGroup
            orientation="horizontal"
            className="h-full w-full"
            defaultLayout={{
              "primary-editor-pane": splitLayout[0],
              "secondary-editor-pane": splitLayout[1],
            }}
            onLayoutChange={(layout) => {
              const primary = layout["primary-editor-pane"];
              const secondary = layout["secondary-editor-pane"];
              if (typeof primary === "number" && typeof secondary === "number") {
                setSplitLayout([primary, secondary]);
              }
            }}
          >
            <Panel id="primary-editor-pane" minSize={15} defaultSize={splitLayout[0]} className="h-full min-h-0">
              <EditorPaneView paneId="primary" />
            </Panel>
            <PanelResizeHandle className="w-1.5 cursor-col-resize bg-transparent transition-colors hover:bg-[#1c3a5e]/60" />
            <Panel id="secondary-editor-pane" minSize={15} defaultSize={splitLayout[1]} className="h-full min-h-0">
              <EditorPaneView paneId="secondary" />
            </Panel>
          </PanelGroup>
        ) : (
          <EditorPaneView paneId="primary" />
        )}
      </div>
    </div>
  );
}
