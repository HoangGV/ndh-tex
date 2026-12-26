import type {CompilerEngineId} from '../compiler/types';
import type {DocumentTypeId, SubjectId} from '../templates/ndhtexCatalog';

export type ProjectNodeKind = 'file' | 'folder';

export type ProjectSourceType = 'indexeddb' | 'fs-directory' | 'fs-single-file';

export type EditorSurfaceTint = 'paper' | 'neutral' | 'warm';

export type SidebarTabId = 'files' | 'outline' | 'search' | 'symbols' | 'appearance';

export interface ProjectRecord {
  id: string;
  name: string;
  mainFile: string;
  sourceType: ProjectSourceType;
  docType?: DocumentTypeId;
  subject?: SubjectId;
  createdAt: number;
  updatedAt: number;
}

export interface ProjectFileRecord {
  path: string;
  kind: ProjectNodeKind;
  isBinary?: boolean;
  content?: string;
  binary?: Uint8Array;
  updatedAt: number;
  /** Thời điểm sửa đổi trên đĩa lần cuối đọc/ghi (dùng để phát hiện tệp bị sửa bên ngoài) */
  diskLastModified?: number;
}

export interface EditorCursorState {
  anchor: number;
  head: number;
  scrollTop: number;
}

export interface WorkspaceSessionState {
  activeProjectId: string;
  openTabs: string[];
  activeTab: string | null;
  cursors: Record<string, EditorCursorState>;
  expandedFolders: string[];
  sidebarOpen: boolean;
  sidebarTab: SidebarTabId;
  /** Tỉ lệ độ rộng cột mã trên tổng không gian (cột 2 + cột 3), từ 0.25 đến 0.75 */
  editorSplitRatio: number;
  editorFontSize: number;
  editorSurfaceTint: EditorSurfaceTint;
  engine: CompilerEngineId;
  autoCompile: boolean;
  autoCompileDelayMs: number;
  syncScrollEnabled: boolean;
}

export interface ExternalConflictState {
  path: string;
  diskLastModified: number;
  expectedLastModified: number;
  diskContent: string;
  localContent: string;
}

export interface FileTreeNode {
  name: string;
  path: string;
  kind: ProjectNodeKind;
  isBinary?: boolean;
  children: FileTreeNode[];
}
