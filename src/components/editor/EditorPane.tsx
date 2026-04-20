import React, { useCallback, useEffect, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import { useEditorStore } from "@/store/editorStore";
import { cn, languageFromPath } from "@/lib/utils";
import { AlertCircle, ChevronDown, ChevronUp, X, Circle, Save, Plus, FolderOpen } from "lucide-react";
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

export default function EditorPane() {
  const { tabs, activeTabId, setActiveTab, closeTab, updateContent, openTab, markSaved, updateTab } = useEditorStore();
  const { editorDiagnosticsOpen, toggleEditorDiagnostics } = useUIStore();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showSaveAs, setShowSaveAs] = useState(false);
  const [saveAsPath, setSaveAsPath] = useState("");
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const monacoRef = useRef<any>(null);
  const editorRef = useRef<any>(null);
  const activeTab = tabs.find((t) => t.id === activeTabId);

  const save = useCallback(async (pathOverride?: string) => {
    if (!activeTab) return;
    const targetPath = pathOverride ?? activeTab.path;
    if (!targetPath) { setShowSaveAs(true); return; }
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
      if (ctrl && e.key.toLowerCase() === "s") { e.preventDefault(); void save(); }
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
    <div className="flex flex-col h-full bg-[#0d0f12]">
      {/* Tab bar */}
      <div className="flex items-center h-9 bg-[#0a0c0f] border-b border-[#1e2530] overflow-x-auto shrink-0">
        <div className="flex items-center h-full">
          {tabs.map((tab) => (
            <div key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={cn("flex items-center gap-1.5 h-full px-3 text-[12px] cursor-pointer border-r border-[#1e2530] whitespace-nowrap select-none group transition-colors",
                tab.id === activeTabId ? "bg-[#0d0f12] text-[#cdd6f0] border-t border-t-[#3b82f6]" : "bg-[#0a0c0f] text-[#4a5568] hover:text-[#7a8ba8] hover:bg-[#0d0f12]")}>
              <span className="text-[10px]">●</span>
              <span>{tab.name}</span>
              <button onClick={(e) => { e.stopPropagation(); closeTab(tab.id); }}
                className={cn("flex items-center justify-center w-3.5 h-3.5 rounded opacity-0 group-hover:opacity-100 transition-all hover:text-[#ef4444]", tab.isDirty && "opacity-100")}>
                {tab.isDirty ? <Circle size={6} className="fill-[#eab308] text-[#eab308]" /> : <X size={10} />}
              </button>
            </div>
          ))}
        </div>
        <button onClick={() => openTab({ name: "untitled", content: "", path: null })}
          className="flex items-center justify-center w-8 h-full text-[#4a5568] hover:text-[#cdd6f0] hover:bg-[#131619] transition-colors shrink-0" title="New file (Ctrl+N)">
          <Plus size={13} />
        </button>
      </div>

      {/* Breadcrumb + save bar */}
      {activeTab && (
        <div className="flex items-center gap-2 px-4 py-1 border-b border-[#161b22] bg-[#0a0c0f] shrink-0">
          <span className="text-[11px] text-[#4a5568] font-mono truncate flex-1">
            {activeTab.path ?? "untitled"}
          </span>
          {saveError && <span className="text-[11px] text-[#ef4444] truncate max-w-xs">{saveError}</span>}
          {!activeTab.path && (
            <button onClick={() => setShowSaveAs(true)}
              className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] bg-[#1a1e24] hover:bg-[#242a34] text-[#4a5568] hover:text-[#cdd6f0] border border-[#1e2530]">
              <FolderOpen size={11} /> Save As
            </button>
          )}
          <button onClick={() => void save()} disabled={saving || !activeTab.isDirty}
            className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] bg-[#1a1e24] hover:bg-[#242a34] text-[#cdd6f0] border border-[#1e2530] disabled:opacity-40 transition-colors">
            <Save size={11} /> {saving ? "Saving…" : "Save"}
          </button>
          <span className="text-[11px] text-[#2d3748] font-mono">{activeTab.language}</span>
        </div>
      )}

      {/* Save As modal */}
      {showSaveAs && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-[#131619] border border-[#1e2530] rounded-xl p-6 w-[480px] shadow-2xl">
            <h3 className="text-[14px] font-semibold text-[#cdd6f0] mb-4">Save As</h3>
            <label className="text-[11px] text-[#4a5568] block mb-1">File path</label>
            <input
              autoFocus value={saveAsPath} onChange={(e) => setSaveAsPath(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void commitSaveAs(); if (e.key === "Escape") setShowSaveAs(false); }}
              placeholder="/home/user/myfile.yaml" className="w-full mb-4" />
            <div className="flex gap-2">
              <button onClick={() => void commitSaveAs()} disabled={!saveAsPath.trim() || saving}
                className="flex-1 px-4 py-2 bg-[#3b82f6] hover:bg-[#2563eb] text-white rounded text-[12px] font-medium disabled:opacity-50">
                {saving ? "Saving…" : "Save"}
              </button>
              <button onClick={() => { setShowSaveAs(false); setSaveAsPath(""); }}
                className="px-4 py-2 bg-[#1a1e24] hover:bg-[#242a34] text-[#cdd6f0] rounded text-[12px] border border-[#1e2530]">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Monaco */}
      <div className="flex-1 overflow-hidden relative">
        {activeTab ? (
          <Editor
            key={activeTab.id}
            value={activeTab.content}
            language={activeTab.language}
            theme="devpit-dark"
            onMount={(editor, monaco) => {
              editorRef.current = editor;
              monacoRef.current = monaco;
              monaco.editor.defineTheme("devpit-dark", MONACO_THEME);
              monaco.editor.setTheme("devpit-dark");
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
          <div className="flex items-center justify-center h-full text-[#2d3748]">
            <div className="text-center">
              <p className="text-base mb-1">No file open</p>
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
