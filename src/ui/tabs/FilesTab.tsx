import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Folder,
  File as FileIcon,
  FileImage,
  FileVideo,
  FileAudio,
  FileCode,
  Package,
  Upload,
  FolderPlus,
  RefreshCw,
  Download,
  Trash2,
  Edit2,
  ChevronRight,
  ArrowUp,
  X,
  AlertTriangle,
} from 'lucide-react';
import { useStore } from '../../app/store';
import type { FileEntry } from '../../services/files';
import { Button } from '../kit';

export const FilesTab: React.FC = () => {
  const { filesService } = useStore();

  const [currentPath, setCurrentPath] = useState<string>('/sdcard');
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modals & Dialogs
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renameTarget, setRenameTarget] = useState<FileEntry | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<FileEntry | null>(null);

  // Upload state
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadFileName, setUploadFileName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadDirectory = useCallback(
    async (path: string) => {
      if (!filesService) return;
      setLoading(true);
      setError(null);
      try {
        const list = await filesService.listFiles(path);
        setEntries(list);
        setCurrentPath(path);
      } catch (err: any) {
        console.error('Error loading directory:', err);
        setError(err.message || 'Failed to list directory');
      } finally {
        setLoading(false);
      }
    },
    [filesService]
  );

  useEffect(() => {
    loadDirectory('/sdcard');
  }, [loadDirectory]);

  // Breadcrumbs
  const pathParts = currentPath.split('/').filter(Boolean);

  const navigateToSegment = (index: number) => {
    const target = '/' + pathParts.slice(0, index + 1).join('/');
    loadDirectory(target);
  };

  const navigateUp = () => {
    if (currentPath === '/' || !currentPath) return;
    const parts = currentPath.split('/').filter(Boolean);
    parts.pop();
    const upPath = '/' + parts.join('/');
    loadDirectory(upPath === '//' ? '/' : upPath || '/');
  };

  // Actions
  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!filesService || !newFolderName.trim()) return;
    try {
      await filesService.createFolder(currentPath, newFolderName.trim());
      setNewFolderOpen(false);
      setNewFolderName('');
      loadDirectory(currentPath);
    } catch (err: any) {
      alert(`Failed to create folder: ${err.message}`);
    }
  };

  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!filesService || !renameTarget || !renameValue.trim()) return;
    try {
      await filesService.renameEntry(renameTarget.path, renameValue.trim());
      setRenameTarget(null);
      loadDirectory(currentPath);
    } catch (err: any) {
      alert(`Failed to rename: ${err.message}`);
    }
  };

  const handleDelete = async () => {
    if (!filesService || !deleteTarget) return;
    try {
      await filesService.deleteEntry(deleteTarget.path);
      setDeleteTarget(null);
      loadDirectory(currentPath);
    } catch (err: any) {
      alert(`Failed to delete: ${err.message}`);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !filesService) return;

    const file = files[0];
    const remotePath = `${currentPath.replace(/\/+$/, '')}/${file.name}`;

    setUploading(true);
    setUploadProgress(0);
    setUploadFileName(file.name);

    try {
      await filesService.uploadFile(file, remotePath, (sent, total) => {
        const pct = Math.round((sent / total) * 100);
        setUploadProgress(pct);
      });
      loadDirectory(currentPath);
    } catch (err: any) {
      alert(`Upload failed: ${err.message}`);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDownload = async (entry: FileEntry) => {
    if (!filesService) return;
    try {
      await filesService.downloadFile(entry.path, entry.name);
    } catch (err: any) {
      if (err.name === 'AbortError') return; // Save dialog dismissed
      alert(`Download failed: ${err.message}`);
    }
  };

  const getFileIcon = (entry: FileEntry) => {
    if (entry.isDir) return <Folder className="w-4 h-4 text-fg-secondary shrink-0" />;
    const ext = entry.name.split('.').pop()?.toLowerCase();
    if (ext === 'apk') return <Package className="w-4 h-4 text-fg-secondary shrink-0" />;
    if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext || ''))
      return <FileImage className="w-4 h-4 text-fg-muted shrink-0" />;
    if (['mp4', 'mkv', 'webm'].includes(ext || ''))
      return <FileVideo className="w-4 h-4 text-fg-muted shrink-0" />;
    if (['mp3', 'ogg', 'wav'].includes(ext || ''))
      return <FileAudio className="w-4 h-4 text-fg-muted shrink-0" />;
    if (['json', 'txt', 'xml', 'log'].includes(ext || ''))
      return <FileCode className="w-4 h-4 text-fg-muted shrink-0" />;
    return <FileIcon className="w-4 h-4 text-fg-muted shrink-0" />;
  };

  return (
    <div className="space-y-4">
      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface border border-line p-3 rounded-card shadow-card">
        {/* Navigation / Breadcrumbs */}
        <div className="flex items-center gap-1.5 overflow-x-auto text-xs text-fg-muted py-1 max-w-xl">
          <button
            onClick={() => loadDirectory('/')}
            className="hover:text-fg-strong px-2 py-1 bg-canvas rounded border border-line hover:border-line-strong transition-colors"
          >
            /
          </button>
          {pathParts.map((part, index) => (
            <React.Fragment key={index}>
              <ChevronRight className="w-3 h-3 text-fg-faint shrink-0" />
              <button
                onClick={() => navigateToSegment(index)}
                className={`hover:text-fg-strong px-2 py-1 rounded transition-colors whitespace-nowrap ${
                  index === pathParts.length - 1
                    ? 'font-medium text-fg-strong bg-raised border border-line-strong'
                    : 'bg-canvas border border-line hover:border-line-strong'
                }`}
              >
                {part}
              </button>
            </React.Fragment>
          ))}
        </div>

        {/* Buttons */}
        <div className="flex items-center gap-2">
          {currentPath !== '/' && (
            <button
              onClick={navigateUp}
              title="Go to parent directory"
              className="p-2 bg-raised hover:bg-overlay text-fg-secondary rounded-lg border border-line-strong transition-colors"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={() => loadDirectory(currentPath)}
            title="Refresh directory"
            className="p-2 bg-raised hover:bg-overlay text-fg-secondary rounded-lg border border-line-strong transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-fg-muted' : ''}`} />
          </button>

          <Button
            onClick={() => setNewFolderOpen(true)}
            variant="secondary" size="sm"
          >
            <FolderPlus className="w-3.5 h-3.5 text-fg-muted" />
            <span>New Folder</span>
          </Button>

          <Button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            variant="primary" size="sm"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload File</span>
          </Button>
        </div>
      </div>

      {/* File List Table */}
      <div className="bg-surface border border-line rounded-card overflow-hidden shadow-card">
        {error && (
          <div className="p-3.5 bg-danger/10 border-b border-danger/25 text-danger text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-fg-secondary">
            <thead className="bg-canvas/60 text-[10px] uppercase tracking-wider text-fg-subtle border-b border-line">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3 w-28">Size</th>
                <th className="px-5 py-3 w-36">Date</th>
                <th className="px-5 py-3 w-24 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {loading && entries.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-fg-subtle">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-fg-muted" />
                    Loading files...
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-fg-subtle">
                    Directory is empty
                  </td>
                </tr>
              ) : (
                entries.map((entry) => (
                  <tr
                    key={entry.path}
                    className="hover:bg-raised/40 transition-colors group cursor-pointer"
                    onClick={() => {
                      if (entry.isDir) loadDirectory(entry.path);
                    }}
                  >
                    <td className="px-5 py-2.5 flex items-center gap-2.5">
                      {getFileIcon(entry)}
                      <span className="font-medium text-fg group-hover:text-fg-strong transition-colors truncate max-w-md">
                        {entry.name}
                      </span>
                    </td>
                    <td className="px-5 py-2.5 text-fg-muted font-mono text-[11px]">
                      {entry.formattedSize}
                    </td>
                    <td className="px-5 py-2.5 text-fg-subtle text-[11px] whitespace-nowrap">
                      {entry.date}
                    </td>
                    <td
                      className="px-5 py-2.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-1">
                        {!entry.isDir && (
                          <button
                            onClick={() => handleDownload(entry)}
                            title="Download to PC"
                            className="p-1 hover:bg-raised text-fg-muted hover:text-fg-strong rounded transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setRenameTarget(entry);
                            setRenameValue(entry.name);
                          }}
                          title="Rename"
                          className="p-1 hover:bg-raised text-fg-muted hover:text-fg-strong rounded transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(entry)}
                          title="Delete"
                          className="p-1 hover:bg-raised text-fg-muted hover:text-danger rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upload Progress Modal */}
      {uploading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in p-4">
          <div className="bg-surface border border-line rounded-card p-6 max-w-md w-full shadow-pop animate-pop-in space-y-4">
            <div className="flex items-center gap-3">
              <Upload className="w-5 h-5 text-fg-secondary" />
              <div>
                <h3 className="text-sm font-bold text-fg">Uploading File</h3>
                <p className="text-xs text-fg-muted truncate max-w-xs">{uploadFileName}</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-fg-muted">
                <span>Transferring...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full bg-canvas rounded-full h-2 overflow-hidden border border-line">
                <div
                  className="h-2 rounded-full bg-accent transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                ></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New Folder Modal */}
      {newFolderOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in p-4">
          <form
            onSubmit={handleCreateFolder}
            className="bg-surface border border-line rounded-card p-6 max-w-md w-full shadow-pop animate-pop-in space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-fg">Create New Folder</h3>
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="text-fg-subtle hover:text-fg-secondary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="text-xs text-fg-muted block mb-1.5">Folder Name</label>
              <input
                type="text"
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="e.g. MyFolder"
                className="w-full bg-canvas border border-line rounded-lg px-3 py-2 text-xs text-fg focus:outline-none focus:border-line-strong"
              />
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                variant="secondary" size="sm"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!newFolderName.trim()}
                variant="primary" size="sm"
              >
                Create
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in p-4">
          <form
            onSubmit={handleRename}
            className="bg-surface border border-line rounded-card p-6 max-w-md w-full shadow-pop animate-pop-in space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-fg">Rename</h3>
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="text-fg-subtle hover:text-fg-secondary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="text-xs text-fg-muted block mb-1.5">New Name</label>
              <input
                type="text"
                autoFocus
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                className="w-full bg-canvas border border-line rounded-lg px-3 py-2 text-xs text-fg focus:outline-none focus:border-line-strong"
              />
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                type="button"
                onClick={() => setRenameTarget(null)}
                variant="secondary" size="sm"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!renameValue.trim() || renameValue === renameTarget.name}
                variant="primary" size="sm"
              >
                Rename
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in p-4">
          <div className="bg-surface border border-line rounded-card p-6 max-w-md w-full shadow-pop animate-pop-in space-y-4">
            <div className="flex items-center gap-2.5 text-danger">
              <Trash2 className="w-5 h-5" />
              <h3 className="text-sm font-bold text-fg">Confirm Deletion</h3>
            </div>
            <p className="text-xs text-fg-muted leading-relaxed">
              Are you sure you want to delete{' '}
              <strong className="text-fg break-all">{deleteTarget.name}</strong>?
              {deleteTarget.isDir && ' This will remove all contents inside this folder.'}
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                onClick={() => setDeleteTarget(null)}
                variant="secondary" size="sm"
              >
                Cancel
              </Button>
              <Button
                onClick={handleDelete}
                variant="danger" size="sm"
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
