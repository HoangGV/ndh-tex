import {
  acceptCompletion,
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
  nextSnippetField,
  prevSnippetField,
  snippet,
} from '@codemirror/autocomplete';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  redo,
  undo,
} from '@codemirror/commands';
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  indentOnInput,
} from '@codemirror/language';
import {highlightSelectionMatches, search, searchKeymap} from '@codemirror/search';
import {Compartment, EditorSelection, EditorState, Prec} from '@codemirror/state';
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import {forwardRef, useEffect, useImperativeHandle, useRef} from 'react';
import type {LoadedTexmfPackage} from '../compiler/texmfLoader';
import {
  createLatexDiagnosticsExtension,
  setDiagnosticsEffect,
  setFlashLineEffect,
  type EditorLineDiagnostic,
} from '../editor/diagnosticsExtension';
import {createLatexCompletionSource} from '../editor/latexCompletions';
import {
  getLatexHighlightExtension,
  latexFoldService,
  latexStreamLanguage,
} from '../editor/latexLanguage';
import {
  createLatexEditingKeymap,
  toggleLatexComment,
  vietnameseEditorPhrases,
} from '../editor/latexShortcuts';
import type {
  EditorCursorState,
  EditorSurfaceTint,
  ProjectFileRecord,
} from '../storage/types';

export interface CodeMirrorEditorHandle {
  jumpToLine: (line: number) => void;
  scrollToLine: (line: number) => void;
  insertText: (text: string, cursorBack?: number) => void;
  insertSnippet: (template: string) => void;
  wrapSelection: (before: string, after: string, placeholder?: string) => void;
  toggleComment: () => void;
  undo: () => void;
  redo: () => void;
  focus: () => void;
}

interface CodeMirrorEditorProps {
  filePath: string;
  value: string;
  initialCursor?: EditorCursorState;
  diagnostics?: EditorLineDiagnostic[];
  projectFiles?: ProjectFileRecord[];
  texmfPackages?: LoadedTexmfPackage[];
  darkMode: boolean;
  fontSize: number;
  surfaceTint: EditorSurfaceTint;
  onChange: (nextValue: string) => void;
  onCursorChange?: (info: {line: number; col: number; cursor: EditorCursorState}) => void;
  onVisibleLineChange?: (topLine: number) => void;
  onFontSizeChange?: (nextSize: number) => void;
  onSaveShortcut?: () => void;
  onCompileShortcut?: () => void;
  onForwardSyncShortcut?: () => void;
}

function resolveSurfaceColors(darkMode: boolean, tint: EditorSurfaceTint) {
  if (darkMode) {
    if (tint === 'warm') {
      return {
        bg: '#161513',
        gutterBg: '#12110f',
        activeLine: 'rgba(122, 162, 247, 0.08)',
        border: '#272522',
        text: '#e4e4e7',
        gutterText: '#71717a',
      };
    }
    if (tint === 'neutral') {
      return {
        bg: '#111215',
        gutterBg: '#0c0d10',
        activeLine: 'rgba(122, 162, 247, 0.08)',
        border: '#23262e',
        text: '#e4e4e7',
        gutterText: '#71717a',
      };
    }
    return {
      bg: '#09090b',
      gutterBg: '#0f0f12',
      activeLine: 'rgba(122, 162, 247, 0.08)',
      border: '#27272a',
      text: '#f4f4f5',
      gutterText: '#71717a',
    };
  }

  if (tint === 'warm') {
    return {
      bg: '#fbfaf6',
      gutterBg: '#f5f3ec',
      activeLine: 'rgba(65, 104, 225, 0.055)',
      border: '#e7e4db',
      text: '#1c1917',
      gutterText: '#8c8577',
    };
  }
  if (tint === 'neutral') {
    return {
      bg: '#f8fafc',
      gutterBg: '#f1f5f9',
      activeLine: 'rgba(65, 104, 225, 0.055)',
      border: '#e2e8f0',
      text: '#0f172a',
      gutterText: '#64748b',
    };
  }
  return {
    bg: '#ffffff',
    gutterBg: '#fafafa',
    activeLine: 'rgba(65, 104, 225, 0.05)',
    border: '#e4e4e7',
    text: '#18181b',
    gutterText: '#a1a1aa',
  };
}

function buildEditorTheme(darkMode: boolean, fontSize: number, tint: EditorSurfaceTint) {
  const palette = resolveSurfaceColors(darkMode, tint);
  return EditorView.theme(
    {
      '&': {
        height: '100%',
        backgroundColor: palette.bg,
        color: palette.text,
        fontSize: `${fontSize}px`,
      },
      '.cm-scroller': {
        overflow: 'auto',
        fontFamily: 'var(--font-mono)',
        lineHeight: '1.65',
      },
      '.cm-content': {
        padding: '12px 0',
        caretColor: '#4168e1',
      },
      '.cm-line': {
        padding: '0 14px',
      },
      '.cm-gutters': {
        backgroundColor: palette.gutterBg,
        color: palette.gutterText,
        borderRight: `1px solid ${palette.border}`,
        fontVariantNumeric: 'tabular-nums',
      },
      '.cm-activeLine': {
        backgroundColor: palette.activeLine,
      },
      '.cm-activeLineGutter': {
        backgroundColor: palette.activeLine,
        color: darkMode ? '#93c5fd' : '#4168e1',
        fontWeight: '600',
      },
      '.cm-selectionBackground, ::selection': {
        backgroundColor: darkMode ? 'rgba(65, 104, 225, 0.35)' : 'rgba(65, 104, 225, 0.18)',
      },
      '&.cm-focused .cm-selectionBackground': {
        backgroundColor: darkMode ? 'rgba(65, 104, 225, 0.42)' : 'rgba(65, 104, 225, 0.22)',
      },
      '.cm-selectionMatch': {
        backgroundColor: darkMode ? 'rgba(65, 104, 225, 0.22)' : 'rgba(65, 104, 225, 0.12)',
      },
      '.cm-matchingBracket': {
        backgroundColor: darkMode ? 'rgba(65, 104, 225, 0.32)' : 'rgba(65, 104, 225, 0.16)',
        outline: `1px solid ${darkMode ? '#7aa2f7' : '#4168e1'}`,
      },
      '.cm-foldPlaceholder': {
        backgroundColor: darkMode ? '#27272a' : '#f4f4f5',
        border: `1px solid ${palette.border}`,
        color: darkMode ? '#a1a1aa' : '#52525b',
        padding: '0 6px',
        margin: '0 4px',
        borderRadius: '3px',
      },
      // Danh sách tự hoàn thành lệnh LaTeX
      '.cm-tooltip.cm-tooltip-autocomplete': {
        backgroundColor: darkMode ? '#18181b' : '#ffffff',
        border: `1px solid ${darkMode ? '#3f3f46' : '#d4d4d8'}`,
        borderRadius: '6px',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.14)',
        fontFamily: 'var(--font-sans)',
        fontSize: '12px',
        overflow: 'hidden',
      },
      '.cm-tooltip-autocomplete > ul': {
        maxHeight: '240px',
      },
      '.cm-tooltip-autocomplete > ul > li': {
        padding: '4px 10px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
      },
      '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
        backgroundColor: '#4168e1',
        color: '#ffffff',
      },
      '.cm-completionLabel': {
        fontFamily: 'var(--font-mono)',
        fontWeight: '500',
      },
      '.cm-completionDetail': {
        fontSize: '11px',
        opacity: '0.72',
        fontStyle: 'normal',
      },
      '.cm-snippetField': {
        backgroundColor: darkMode ? 'rgba(65, 104, 225, 0.24)' : 'rgba(65, 104, 225, 0.12)',
        borderBottom: `1px dashed ${darkMode ? '#7aa2f7' : '#4168e1'}`,
        borderRadius: '2px',
      },
      '.cm-snippetFieldPosition': {
        borderLeft: `1.5px solid ${darkMode ? '#7aa2f7' : '#4168e1'}`,
      },
      // Thanh tìm kiếm & thay thế nội tệp (Ctrl+F / Ctrl+H)
      '.cm-panels': {
        backgroundColor: darkMode ? '#18181b' : '#fafafa',
        color: palette.text,
        borderBottom: `1px solid ${palette.border}`,
        fontFamily: 'var(--font-sans)',
        fontSize: '12px',
      },
      '.cm-panel.cm-search': {
        padding: '6px 10px',
      },
      '.cm-panel.cm-search input, .cm-panel.cm-search button': {
        fontSize: '12px',
        borderRadius: '4px',
      },
      '.cm-panel.cm-search input': {
        backgroundColor: darkMode ? '#09090b' : '#ffffff',
        color: palette.text,
        border: `1px solid ${darkMode ? '#3f3f46' : '#d4d4d8'}`,
        padding: '2px 7px',
      },
      '.cm-panel.cm-search button': {
        backgroundColor: darkMode ? '#27272a' : '#ffffff',
        color: palette.text,
        border: `1px solid ${darkMode ? '#3f3f46' : '#d4d4d8'}`,
        backgroundImage: 'none',
        padding: '2px 8px',
        cursor: 'pointer',
      },
      '.cm-panel.cm-search button:hover': {
        borderColor: '#4168e1',
      },
    },
    {dark: darkMode}
  );
}

export const CodeMirrorEditor = forwardRef<CodeMirrorEditorHandle, CodeMirrorEditorProps>(
  function CodeMirrorEditor(
    {
      filePath,
      value,
      initialCursor,
      diagnostics,
      projectFiles,
      texmfPackages,
      darkMode,
      fontSize,
      surfaceTint,
      onChange,
      onCursorChange,
      onVisibleLineChange,
      onFontSizeChange,
      onSaveShortcut,
      onCompileShortcut,
      onForwardSyncShortcut,
    },
    ref
  ) {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const viewRef = useRef<EditorView | null>(null);
    const themeCompartmentRef = useRef(new Compartment());
    const highlightCompartmentRef = useRef(new Compartment());
    const flashTimerRef = useRef<number | null>(null);
    const suppressScrollEmitUntilRef = useRef<number>(0);

    const callbacksRef = useRef({
      onChange,
      onCursorChange,
      onVisibleLineChange,
      onFontSizeChange,
      onSaveShortcut,
      onCompileShortcut,
      onForwardSyncShortcut,
    });
    callbacksRef.current = {
      onChange,
      onCursorChange,
      onVisibleLineChange,
      onFontSizeChange,
      onSaveShortcut,
      onCompileShortcut,
      onForwardSyncShortcut,
    };

    const completionDataRef = useRef({
      files: projectFiles ?? [],
      texmfPackages: texmfPackages ?? [],
    });
    completionDataRef.current = {
      files: projectFiles ?? [],
      texmfPackages: texmfPackages ?? [],
    };

    const fontSizeRef = useRef(fontSize);
    fontSizeRef.current = fontSize;

    const diagnosticsRef = useRef<EditorLineDiagnostic[]>(diagnostics ?? []);
    diagnosticsRef.current = diagnostics ?? [];

    const suppressExternalSyncRef = useRef(false);

    useImperativeHandle(ref, () => ({
      jumpToLine(lineNum: number) {
        const view = viewRef.current;
        if (!view) return;
        const clamped = Math.max(1, Math.min(lineNum, view.state.doc.lines));
        const line = view.state.doc.line(clamped);
        suppressScrollEmitUntilRef.current = performance.now() + 350;
        view.dispatch({
          selection: {anchor: line.from, head: line.to},
          effects: [
            EditorView.scrollIntoView(line.from, {y: 'center'}),
            setFlashLineEffect.of(clamped),
          ],
        });
        view.focus();

        if (flashTimerRef.current !== null) {
          window.clearTimeout(flashTimerRef.current);
        }
        flashTimerRef.current = window.setTimeout(() => {
          viewRef.current?.dispatch({effects: setFlashLineEffect.of(null)});
        }, 1700);
      },
      scrollToLine(lineNum: number) {
        const view = viewRef.current;
        if (!view) return;
        const clamped = Math.max(1, Math.min(lineNum, view.state.doc.lines));
        const line = view.state.doc.line(clamped);
        const block = view.lineBlockAt(line.from);
        suppressScrollEmitUntilRef.current = performance.now() + 320;
        const targetTop = Math.max(0, block.top - view.scrollDOM.clientHeight * 0.2);
        view.scrollDOM.scrollTop = targetTop;
      },
      insertText(text: string, cursorBack = 0) {
        const view = viewRef.current;
        if (!view) return;
        const sel = view.state.selection.main;
        const nextPos = Math.max(
          sel.from,
          sel.from + text.length - Math.max(0, cursorBack)
        );
        view.dispatch({
          changes: {from: sel.from, to: sel.to, insert: text},
          selection: {anchor: nextPos, head: nextPos},
          scrollIntoView: true,
          userEvent: 'input',
        });
        view.focus();
      },
      insertSnippet(template: string) {
        const view = viewRef.current;
        if (!view) return;
        const sel = view.state.selection.main;
        const applyFn = snippet(template);
        applyFn(view, null, sel.from, sel.to);
        view.focus();
      },
      wrapSelection(before: string, after: string, placeholder = '') {
        const view = viewRef.current;
        if (!view) return;
        const changes = view.state.changeByRange((range) => {
          const selected = view.state.sliceDoc(range.from, range.to);
          const inner = selected || placeholder;
          const insert = `${before}${inner}${after}`;
          const anchor = range.from + before.length;
          const head = anchor + inner.length;
          return {
            changes: {from: range.from, to: range.to, insert},
            range: EditorSelection.range(anchor, head),
          };
        });
        view.dispatch(
          view.state.update(changes, {
            scrollIntoView: true,
            userEvent: 'input',
          })
        );
        view.focus();
      },
      toggleComment() {
        const view = viewRef.current;
        if (!view) return;
        toggleLatexComment(view);
        view.focus();
      },
      undo() {
        const view = viewRef.current;
        if (!view) return;
        undo(view);
        view.focus();
      },
      redo() {
        const view = viewRef.current;
        if (!view) return;
        redo(view);
        view.focus();
      },
      focus() {
        viewRef.current?.focus();
      },
    }));

    // Khởi tạo EditorView mới khi đổi sang tệp khác
    useEffect(() => {
      const host = hostRef.current;
      if (!host) return;

      const docLen = value.length;
      const anchor = Math.max(0, Math.min(initialCursor?.anchor ?? 0, docLen));
      const head = Math.max(0, Math.min(initialCursor?.head ?? anchor, docLen));

      const shortcutKeymap = keymap.of([
        {
          key: 'Mod-s',
          run: () => {
            callbacksRef.current.onSaveShortcut?.();
            return true;
          },
        },
        {
          key: 'Mod-Enter',
          run: () => {
            callbacksRef.current.onCompileShortcut?.();
            return true;
          },
        },
        {
          key: 'Mod-Shift-j',
          run: () => {
            callbacksRef.current.onForwardSyncShortcut?.();
            return true;
          },
        },
      ]);

      const state = EditorState.create({
        doc: value,
        selection: {anchor, head},
        extensions: [
          vietnameseEditorPhrases,
          createLatexDiagnosticsExtension(),
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          history(),
          drawSelection(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          highlightSelectionMatches(),
          search({top: true}),
          autocompletion({
            override: [createLatexCompletionSource(() => completionDataRef.current)],
            activateOnTyping: true,
            maxRenderedOptions: 24,
            icons: false,
          }),
          foldGutter({
            openText: '▾',
            closedText: '▸',
          }),
          latexStreamLanguage,
          latexFoldService,
          EditorView.lineWrapping,
          shortcutKeymap,
          createLatexEditingKeymap(),
          Prec.high(
            keymap.of([
              {
                key: 'Tab',
                run: (view) => {
                  if (acceptCompletion(view)) return true;
                  if (nextSnippetField(view)) return true;
                  return false;
                },
              },
              {
                key: 'Shift-Tab',
                run: (view) => {
                  if (prevSnippetField(view)) return true;
                  return false;
                },
              },
            ])
          ),
          keymap.of([
            ...closeBracketsKeymap,
            ...completionKeymap,
            ...searchKeymap,
            indentWithTab,
            ...foldKeymap,
            ...defaultKeymap,
            ...historyKeymap,
          ]),
          themeCompartmentRef.current.of(buildEditorTheme(darkMode, fontSize, surfaceTint)),
          highlightCompartmentRef.current.of(getLatexHighlightExtension(darkMode)),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              suppressExternalSyncRef.current = true;
              callbacksRef.current.onChange(update.state.doc.toString());
              queueMicrotask(() => {
                suppressExternalSyncRef.current = false;
              });
            }
            if (update.selectionSet || update.docChanged) {
              const sel = update.state.selection.main;
              const lineObj = update.state.doc.lineAt(sel.head);
              callbacksRef.current.onCursorChange?.({
                line: lineObj.number,
                col: sel.head - lineObj.from + 1,
                cursor: {
                  anchor: sel.anchor,
                  head: sel.head,
                  scrollTop: update.view.scrollDOM.scrollTop,
                },
              });
            }
          }),
        ],
      });

      const view = new EditorView({
        state,
        parent: host,
      });
      viewRef.current = view;

      // Áp dụng các đánh dấu lỗi hiện có ngay khi mở tệp
      if (diagnosticsRef.current.length > 0) {
        view.dispatch({
          effects: setDiagnosticsEffect.of(diagnosticsRef.current),
        });
      }

      // Khôi phục vị trí cuộn của tệp
      if (initialCursor && initialCursor.scrollTop > 0) {
        suppressScrollEmitUntilRef.current = performance.now() + 250;
        requestAnimationFrame(() => {
          view.scrollDOM.scrollTop = initialCursor.scrollTop;
        });
      }

      // Báo vị trí dòng ban đầu lên thanh trạng thái
      const initLine = state.doc.lineAt(head);
      callbacksRef.current.onCursorChange?.({
        line: initLine.number,
        col: head - initLine.from + 1,
        cursor: {
          anchor,
          head,
          scrollTop: initialCursor?.scrollTop ?? 0,
        },
      });

      // Lưu vị trí cuộn + phát tín hiệu đồng bộ cuộn Mã -> PDF
      let scrollSaveTimer: number | null = null;
      let scrollSyncRaf: number | null = null;
      const onScroll = () => {
        if (scrollSaveTimer !== null) window.clearTimeout(scrollSaveTimer);
        scrollSaveTimer = window.setTimeout(() => {
          const sel = view.state.selection.main;
          const lineObj = view.state.doc.lineAt(sel.head);
          callbacksRef.current.onCursorChange?.({
            line: lineObj.number,
            col: sel.head - lineObj.from + 1,
            cursor: {
              anchor: sel.anchor,
              head: sel.head,
              scrollTop: view.scrollDOM.scrollTop,
            },
          });
        }, 180);

        if (performance.now() < suppressScrollEmitUntilRef.current) return;
        if (scrollSyncRaf !== null) return;
        scrollSyncRaf = requestAnimationFrame(() => {
          scrollSyncRaf = null;
          if (performance.now() < suppressScrollEmitUntilRef.current) return;
          const probeHeight =
            view.scrollDOM.scrollTop + Math.min(80, view.scrollDOM.clientHeight * 0.2);
          const block = view.lineBlockAtHeight(probeHeight);
          const topLine = view.state.doc.lineAt(block.from).number;
          callbacksRef.current.onVisibleLineChange?.(topLine);
        });
      };
      view.scrollDOM.addEventListener('scroll', onScroll, {passive: true});

      // Ctrl + lăn chuột zoom riêng cột mã
      const onWheel = (e: WheelEvent) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        const delta = e.deltaY < 0 ? 1 : -1;
        const nextSize = Math.max(10, Math.min(24, fontSizeRef.current + delta));
        if (nextSize !== fontSizeRef.current) {
          callbacksRef.current.onFontSizeChange?.(nextSize);
        }
      };
      view.dom.addEventListener('wheel', onWheel, {passive: false});

      return () => {
        if (scrollSaveTimer !== null) window.clearTimeout(scrollSaveTimer);
        if (scrollSyncRaf !== null) cancelAnimationFrame(scrollSyncRaf);
        if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
        view.scrollDOM.removeEventListener('scroll', onScroll);
        view.dom.removeEventListener('wheel', onWheel);
        view.destroy();
        viewRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filePath]);

    // Đồng bộ nội dung nếu tệp bị nạp lại từ đĩa hoặc bị thay thế toàn dự án
    useEffect(() => {
      const view = viewRef.current;
      if (!view || suppressExternalSyncRef.current) return;
      const current = view.state.doc.toString();
      if (current !== value) {
        view.dispatch({
          changes: {from: 0, to: current.length, insert: value},
        });
      }
    }, [value]);

    // Cập nhật đánh dấu dòng lỗi & cảnh báo ngay trên trình soạn thảo
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({
        effects: setDiagnosticsEffect.of(diagnostics ?? []),
      });
    }, [diagnostics]);

    // Cập nhật sáng/tối, cỡ chữ, màu nền ngay lập tức mà không mất undo hay con trỏ
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({
        effects: [
          themeCompartmentRef.current.reconfigure(buildEditorTheme(darkMode, fontSize, surfaceTint)),
          highlightCompartmentRef.current.reconfigure(getLatexHighlightExtension(darkMode)),
        ],
      });
    }, [darkMode, fontSize, surfaceTint]);

    return (
      <div
        ref={hostRef}
        className="h-full w-full overflow-hidden"
        aria-label={`Trình soạn thảo mã LaTeX — ${filePath}`}
      />
    );
  }
);
