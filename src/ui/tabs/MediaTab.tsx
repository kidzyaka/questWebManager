import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Image,
  Video,
  RefreshCw,
  Download,
  X,
  Filter,
  Grid3X3,
  List,
  ChevronLeft,
  ChevronRight,
  Play,
  Camera,
  Film,
  Loader2,
  AlertTriangle,
  Folder,
  Check,
  AlertCircle,
} from 'lucide-react';
import { useStore } from '../../app/store';
import type { MediaItem } from '../../services/media';
import { formatFileSize } from '../../services/files';
import { triggerBrowserDownload } from '../../services/download';
import { Button } from '../kit';

type ViewMode = 'grid' | 'list';
type MediaFilter = 'all' | 'photo' | 'video';

interface DownloadProgressState {
  item: MediaItem;
  received: number;
  total: number;
  percent: number;
  controller: AbortController;
}

export const MediaTab: React.FC = () => {
  const { mediaService } = useStore();

  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [filter, setFilter] = useState<MediaFilter>('all');

  // Lightbox state
  const [previewItem, setPreviewItem] = useState<MediaItem | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewProgress, setPreviewProgress] = useState<{ received: number; total: number; percent: number } | null>(null);
  const [autoSaveWhenLoaded, setAutoSaveWhenLoaded] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const previewAbortRef = useRef<AbortController | null>(null);
  const autoSaveRef = useRef<boolean>(false);

  // Standalone download state (from grid or list)
  const [activeDownload, setActiveDownload] = useState<DownloadProgressState | null>(null);

  // Thumbnail cache: path -> blob URL
  const thumbCache = useRef<Map<string, string>>(new Map());
  const [thumbUrls, setThumbUrls] = useState<Map<string, string>>(new Map());
  const [loadingThumbs, setLoadingThumbs] = useState<Set<string>>(new Set());

  const loadMedia = useCallback(async () => {
    if (!mediaService) return;
    setLoading(true);
    setError(null);
    try {
      const result = await mediaService.scanMedia();
      setItems(result);
    } catch (err: any) {
      console.error('Error scanning media:', err);
      setError(err.message || 'Failed to scan media directories');
    } finally {
      setLoading(false);
    }
  }, [mediaService]);

  useEffect(() => {
    loadMedia();
  }, [loadMedia]);

  // Clean up blob URLs on unmount
  useEffect(() => {
    return () => {
      for (const url of thumbCache.current.values()) {
        URL.revokeObjectURL(url);
      }
      if (previewAbortRef.current) {
        previewAbortRef.current.abort();
      }
    };
  }, []);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((i) => i.type === filter);
  }, [items, filter]);

  const photoCount = useMemo(() => items.filter((i) => i.type === 'photo').length, [items]);
  const videoCount = useMemo(() => items.filter((i) => i.type === 'video').length, [items]);

  // Load thumbnail for a single photo
  const loadThumbnail = useCallback(
    async (item: MediaItem) => {
      if (!mediaService) return;
      if (thumbCache.current.has(item.path)) return;
      if (loadingThumbs.has(item.path)) return;

      setLoadingThumbs((prev) => new Set(prev).add(item.path));
      try {
        const blob = await mediaService.pullAsBlob(item.path);
        const url = URL.createObjectURL(blob);
        thumbCache.current.set(item.path, url);
        setThumbUrls((prev) => new Map(prev).set(item.path, url));
      } catch (err) {
        console.warn(`Failed to load thumbnail for ${item.name}:`, err);
      } finally {
        setLoadingThumbs((prev) => {
          const next = new Set(prev);
          next.delete(item.path);
          return next;
        });
      }
    },
    [mediaService, loadingThumbs]
  );

  // Lazy-load thumbnails for visible photos (load first batch)
  useEffect(() => {
    const photosToLoad = filteredItems
      .filter((i) => i.type === 'photo' && !thumbCache.current.has(i.path))
      .slice(0, 12);

    for (const item of photosToLoad) {
      loadThumbnail(item);
    }
  }, [filteredItems]); // eslint-disable-line react-hooks/exhaustive-deps

  // Open preview / lightbox with live progress and cancel support
  const openPreview = useCallback(
    async (item: MediaItem) => {
      if (!mediaService) return;

      // Abort any ongoing preview transfer
      if (previewAbortRef.current) {
        previewAbortRef.current.abort();
      }
      const controller = new AbortController();
      previewAbortRef.current = controller;

      setPreviewItem(item);
      setPreviewLoading(true);
      setPreviewBlobUrl(null);
      setPreviewProgress({ received: 0, total: item.size, percent: 0 });
      setAutoSaveWhenLoaded(false);
      autoSaveRef.current = false;
      setVideoError(false);
      setDownloadSuccess(false);

      try {
        const blob = await mediaService.pullAsBlob(
          item.path,
          (received) => {
            const total = item.size || received;
            const percent = total > 0 ? Math.min(100, Math.round((received / total) * 100)) : 0;
            setPreviewProgress({ received, total, percent });
          },
          controller.signal
        );

        if (controller.signal.aborted) return;

        const url = URL.createObjectURL(blob);
        setPreviewBlobUrl(url);

        // If the user clicked "Download" while it was loading, trigger the file download now
        if (autoSaveRef.current) {
          triggerBrowserDownload(url, item.name);
          setDownloadSuccess(true);
          setTimeout(() => setDownloadSuccess(false), 3000);
        }
      } catch (err: any) {
        if (err.name === 'AbortError' || controller.signal.aborted) {
          // User aborted, clean exit
          return;
        }
        console.error('Failed to load preview:', err);
        setError(`Failed to load ${item.name}: ${err.message}`);
        setPreviewItem(null);
      } finally {
        if (!controller.signal.aborted) {
          setPreviewLoading(false);
        }
      }
    },
    [mediaService]
  );

  const closePreview = useCallback(() => {
    if (previewAbortRef.current) {
      previewAbortRef.current.abort();
      previewAbortRef.current = null;
    }
    if (previewBlobUrl) {
      URL.revokeObjectURL(previewBlobUrl);
    }
    setPreviewItem(null);
    setPreviewBlobUrl(null);
    setPreviewLoading(false);
    setPreviewProgress(null);
    setAutoSaveWhenLoaded(false);
    autoSaveRef.current = false;
    setVideoError(false);
  }, [previewBlobUrl]);

  // Navigate in lightbox
  const navigatePreview = useCallback(
    (direction: -1 | 1) => {
      if (!previewItem) return;
      const idx = filteredItems.findIndex((i) => i.path === previewItem.path);
      if (idx === -1) return;
      const nextIdx = idx + direction;
      if (nextIdx < 0 || nextIdx >= filteredItems.length) return;
      openPreview(filteredItems[nextIdx]);
    },
    [previewItem, filteredItems, openPreview]
  );

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (!previewItem) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePreview();
      if (e.key === 'ArrowLeft') navigatePreview(-1);
      if (e.key === 'ArrowRight') navigatePreview(1);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [previewItem, closePreview, navigatePreview]);

  /**
   * Handle download inside the preview modal
   */
  const handlePreviewDownloadClick = () => {
    if (!previewItem) return;

    if (previewBlobUrl) {
      // Blob is ready in memory: download immediately!
      triggerBrowserDownload(previewBlobUrl, previewItem.name);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 3000);
    } else if (previewLoading) {
      // Still transferring: flag auto-save as soon as transfer finishes
      setAutoSaveWhenLoaded(true);
      autoSaveRef.current = true;
    }
  };

  /**
   * Start a dedicated file download with progress modal (from grid or list)
   */
  const startDirectDownload = async (item: MediaItem) => {
    if (!mediaService) return;

    // Check if we already have it in preview
    if (previewItem?.path === item.path && previewBlobUrl) {
      triggerBrowserDownload(previewBlobUrl, item.name);
      return;
    }

    const controller = new AbortController();
    setActiveDownload({
      item,
      received: 0,
      total: item.size,
      percent: 0,
      controller,
    });

    try {
      await mediaService.downloadFile(
        item.path,
        item.name,
        (received) => {
          const total = item.size || received;
          const percent = total > 0 ? Math.min(100, Math.round((received / total) * 100)) : 0;
          setActiveDownload((prev) => (prev ? { ...prev, received, total, percent } : null));
        },
        controller.signal
      );
    } catch (err: any) {
      if (err.name !== 'AbortError' && !controller.signal.aborted) {
        console.error('Download failed:', err);
        alert(`Download failed: ${err.message}`);
      }
    } finally {
      setActiveDownload(null);
    }
  };

  const cancelDirectDownload = () => {
    if (activeDownload) {
      activeDownload.controller.abort();
      setActiveDownload(null);
    }
  };

  const getDir = (path: string) => {
    const i = path.lastIndexOf('/');
    return i > 0 ? path.substring(0, i) : '/';
  };

  return (
    <div className="space-y-4">
      {/* Header Stats */}
      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-2 px-3 py-2 bg-surface border border-line rounded-lg">
          <Camera className="w-4 h-4 text-fg-muted" />
          <span className="text-xs text-fg-secondary font-medium">{photoCount} Photos</span>
        </div>
        <div className="flex items-center gap-2 px-3 py-2 bg-surface border border-line rounded-lg">
          <Film className="w-4 h-4 text-fg-muted" />
          <span className="text-xs text-fg-secondary font-medium">{videoCount} Videos</span>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface border border-line p-3 rounded-card shadow-card">
        {/* Filter */}
        <div className="flex items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-fg-subtle" />
          {(['all', 'photo', 'video'] as MediaFilter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-2.5 py-1 text-xs rounded-lg transition-colors ${
                filter === f
                  ? 'bg-raised text-fg-strong font-medium border border-line-strong'
                  : 'text-fg-muted hover:bg-raised/60 hover:text-fg'
              }`}
            >
              {f === 'all' ? 'All' : f === 'photo' ? 'Photos' : 'Videos'}
            </button>
          ))}
        </div>

        {/* View + Refresh */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-canvas border border-line rounded-lg overflow-hidden">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 transition-colors ${
                viewMode === 'grid'
                  ? 'bg-raised text-fg-strong'
                  : 'text-fg-subtle hover:text-fg-secondary'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 transition-colors ${
                viewMode === 'list'
                  ? 'bg-raised text-fg-strong'
                  : 'text-fg-subtle hover:text-fg-secondary'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={loadMedia}
            title="Rescan media"
            className="p-2 bg-raised hover:bg-overlay text-fg-secondary rounded-lg border border-line-strong transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-fg-muted' : ''}`} />
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="p-3.5 bg-danger/10 border border-danger/25 rounded-card text-danger text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Content */}
      <div className="bg-surface border border-line rounded-card overflow-hidden shadow-card">
        {loading && items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-fg-subtle">
            <RefreshCw className="w-6 h-6 animate-spin mb-3 text-fg-muted" />
            <p className="text-sm">Scanning media directories...</p>
            <p className="text-xs text-fg-faint mt-1">This may take a moment</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-fg-subtle">
            <Image className="w-8 h-8 mb-3 text-fg-faint" />
            <p className="text-sm font-medium text-fg-muted">No media found</p>
            <p className="text-xs text-fg-faint mt-1">
              {filter !== 'all'
                ? `No ${filter === 'photo' ? 'photos' : 'videos'} found. Try changing the filter.`
                : 'Take screenshots or record videos on your headset first.'}
            </p>
          </div>
        ) : viewMode === 'grid' ? (
          /* Grid View */
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 p-2">
            {filteredItems.map((item) => (
              <div
                key={item.path}
                className="group relative aspect-video bg-canvas rounded-lg overflow-hidden cursor-pointer hover:ring-2 hover:ring-accent/60 transition-all border border-line/80"
                onClick={() => openPreview(item)}
                onMouseEnter={() => {
                  if (item.type === 'photo' && !thumbCache.current.has(item.path)) {
                    loadThumbnail(item);
                  }
                }}
              >
                {/* Thumbnail or Placeholder */}
                {item.type === 'photo' && thumbUrls.has(item.path) ? (
                  <img
                    src={thumbUrls.get(item.path)}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    {item.type === 'video' ? (
                      <div className="relative flex items-center justify-center">
                        <Film className="w-8 h-8 text-fg-faint" />
                        <Play className="w-4 h-4 text-fg-subtle absolute" />
                      </div>
                    ) : loadingThumbs.has(item.path) ? (
                      <Loader2 className="w-5 h-5 text-fg-faint animate-spin" />
                    ) : (
                      <Image className="w-8 h-8 text-fg-faint" />
                    )}
                  </div>
                )}

                {/* Quick Download Button on Grid Item (Top Left) */}
                <div className="absolute top-1.5 left-1.5 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      startDirectDownload(item);
                    }}
                    title="Download to PC"
                    className="p-1.5 bg-surface/90 hover:bg-raised text-fg hover:text-fg-strong rounded-md border border-line-strong backdrop-blur-sm transition-colors shadow-md"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Type badge (Top Right) */}
                <div className="absolute top-1.5 right-1.5 pointer-events-none">
                  {item.type === 'video' ? (
                    <span className="px-1.5 py-0.5 bg-info/80 text-fg-strong text-[9px] font-medium rounded backdrop-blur-sm">
                      VIDEO
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 bg-success/80 text-fg-strong text-[9px] font-medium rounded backdrop-blur-sm">
                      PHOTO
                    </span>
                  )}
                </div>

                {/* Overlay on hover */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-2 pointer-events-none">
                  <p className="text-[10px] text-fg-strong font-medium truncate">{item.name}</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[9px] text-fg-muted">{item.formattedSize}</span>
                    <span className="text-[9px] text-fg-subtle">•</span>
                    <span className="text-[9px] text-fg-muted">{item.date}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* List View */
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-fg-secondary">
              <thead className="bg-canvas/60 text-[10px] uppercase tracking-wider text-fg-subtle border-b border-line">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3 w-20">Type</th>
                  <th className="px-5 py-3 w-28">Size</th>
                  <th className="px-5 py-3 w-36">Date</th>
                  <th className="px-5 py-3 w-48">Directory</th>
                  <th className="px-5 py-3 w-24 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {filteredItems.map((item) => (
                  <tr
                    key={item.path}
                    className="hover:bg-raised/40 transition-colors group cursor-pointer"
                    onClick={() => openPreview(item)}
                  >
                    <td className="px-5 py-2.5 flex items-center gap-2.5">
                      {item.type === 'photo' ? (
                        <Image className="w-4 h-4 text-success shrink-0" />
                      ) : (
                        <Video className="w-4 h-4 text-info shrink-0" />
                      )}
                      <span className="font-medium text-fg group-hover:text-fg-strong transition-colors truncate max-w-sm">
                        {item.name}
                      </span>
                    </td>
                    <td className="px-5 py-2.5">
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-medium rounded ${
                          item.type === 'photo'
                            ? 'bg-success/15 text-success border border-success/25'
                            : 'bg-info/15 text-info border border-info/25'
                        }`}
                      >
                        {item.type === 'photo' ? 'Photo' : 'Video'}
                      </span>
                    </td>
                    <td className="px-5 py-2.5 text-fg-muted font-mono text-[11px]">
                      {item.formattedSize}
                    </td>
                    <td className="px-5 py-2.5 text-fg-subtle text-[11px] whitespace-nowrap">
                      {item.date}
                    </td>
                    <td className="px-5 py-2.5">
                      <div className="flex items-center gap-1 text-fg-faint text-[11px] truncate max-w-[10rem]">
                        <Folder className="w-3 h-3 shrink-0" />
                        <span className="truncate">{getDir(item.path)}</span>
                      </div>
                    </td>
                    <td className="px-5 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => startDirectDownload(item)}
                        disabled={activeDownload?.item.path === item.path}
                        title="Download to PC"
                        className="p-1 hover:bg-raised text-fg-muted hover:text-fg-strong disabled:opacity-50 rounded transition-colors"
                      >
                        {activeDownload?.item.path === item.path ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-fg" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Standalone Direct Download Modal with Progress Bar */}
      {activeDownload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in p-4">
          <div className="bg-surface border border-line rounded-card p-6 max-w-md w-full shadow-pop animate-pop-in space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Download className="w-5 h-5 text-fg-secondary" />
                <div>
                  <h3 className="text-sm font-bold text-fg">Downloading to PC</h3>
                  <p className="text-xs text-fg-muted truncate max-w-xs">{activeDownload.item.name}</p>
                </div>
              </div>
              <button
                onClick={cancelDirectDownload}
                className="text-fg-subtle hover:text-fg-secondary text-xs px-2 py-1 rounded bg-raised"
              >
                Cancel
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-fg-muted">
                <span>
                  {formatFileSize(activeDownload.received)} / {activeDownload.item.formattedSize}
                </span>
                <span className="font-mono text-fg">{activeDownload.percent}%</span>
              </div>
              <div className="w-full bg-canvas rounded-full h-2.5 overflow-hidden border border-line">
                <div
                  className="h-2.5 rounded-full bg-accent transition-all duration-150"
                  style={{ width: `${activeDownload.percent}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox / Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md animate-fade-in flex items-center justify-center p-4"
          onClick={closePreview}
        >
          {/* Close button */}
          <button
            onClick={closePreview}
            title="Close (Esc)"
            className="absolute top-4 right-4 z-50 p-2 bg-surface/80 hover:bg-raised text-fg-secondary rounded-lg border border-line-strong transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Navigation Arrows */}
          {(() => {
            const idx = filteredItems.findIndex((i) => i.path === previewItem.path);
            return (
              <>
                {idx > 0 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      navigatePreview(-1);
                    }}
                    title="Previous (Left Arrow)"
                    className="absolute left-4 z-50 p-2 bg-surface/80 hover:bg-raised text-fg-secondary rounded-lg border border-line-strong transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                )}
                {idx < filteredItems.length - 1 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      navigatePreview(1);
                    }}
                    title="Next (Right Arrow)"
                    className="absolute right-4 z-50 p-2 bg-surface/80 hover:bg-raised text-fg-secondary rounded-lg border border-line-strong transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                )}
              </>
            );
          })()}

          {/* Lightbox Body */}
          <div
            className="max-w-[90vw] max-h-[85vh] flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Loading Screen with Real-Time Progress Bar */}
            {previewLoading ? (
              <div className="flex flex-col items-center justify-center py-16 px-8 bg-surface/90 rounded-2xl border border-line max-w-md w-full shadow-pop animate-pop-in text-center">
                <Loader2 className="w-8 h-8 text-fg-secondary animate-spin mb-4" />
                <p className="text-sm font-semibold text-fg mb-1">
                  Loading {previewItem.type === 'video' ? 'Video' : 'Photo'}...
                </p>
                <p className="text-xs text-fg-muted truncate max-w-xs mb-4">
                  {previewItem.name}
                </p>

                {/* Progress bar */}
                <div className="w-full space-y-1.5 mb-6">
                  <div className="flex justify-between text-xs text-fg-muted">
                    <span>
                      {previewProgress
                        ? `${formatFileSize(previewProgress.received)} / ${previewItem.formattedSize}`
                        : previewItem.formattedSize}
                    </span>
                    <span className="font-mono text-fg">
                      {previewProgress ? `${previewProgress.percent}%` : '0%'}
                    </span>
                  </div>
                  <div className="w-full bg-canvas rounded-full h-2.5 overflow-hidden border border-line">
                    <div
                      className="h-2.5 rounded-full bg-accent transition-all duration-150"
                      style={{ width: `${previewProgress?.percent || 0}%` }}
                    />
                  </div>
                </div>

                {/* Loading Action Buttons */}
                <div className="flex items-center gap-3">
                  <Button
                    onClick={closePreview}
                    variant="secondary" size="sm"
                  >
                    Cancel
                  </Button>

                  <button
                    onClick={handlePreviewDownloadClick}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                      autoSaveWhenLoaded
                        ? 'bg-raised text-fg-secondary border border-line-strong'
                        : 'bg-accent hover:bg-accent-hover text-accent-fg shadow-sm'
                    }`}
                  >
                    {autoSaveWhenLoaded ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving to PC when loaded...</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        <span>Download to PC</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : previewBlobUrl ? (
              previewItem.type === 'photo' ? (
                <img
                  src={previewBlobUrl}
                  alt={previewItem.name}
                  className="max-w-full max-h-[75vh] rounded-lg shadow-pop animate-pop-in object-contain"
                />
              ) : (
                <div className="relative max-w-full max-h-[75vh] flex flex-col items-center">
                  {videoError ? (
                    <div className="flex flex-col items-center justify-center p-8 bg-surface border border-line rounded-card text-center max-w-md">
                      <AlertCircle className="w-10 h-10 text-warning mb-3" />
                      <h4 className="text-sm font-semibold text-fg mb-1">
                        Cannot play video in browser
                      </h4>
                      <p className="text-xs text-fg-muted mb-5 leading-relaxed">
                        This video format (often HEVC/H.265 recorded by Quest) cannot be decoded directly by your browser.
                        Download it to play in your local media player.
                      </p>
                      <Button
                        onClick={handlePreviewDownloadClick}
                        variant="primary"
                      >
                        <Download className="w-4 h-4" />
                        <span>Download Video to PC</span>
                      </Button>
                    </div>
                  ) : (
                    <video
                      src={previewBlobUrl}
                      controls
                      autoPlay
                      onError={() => setVideoError(true)}
                      className="max-w-full max-h-[75vh] rounded-lg shadow-pop animate-pop-in"
                    />
                  )}
                </div>
              )
            ) : null}

            {/* Bottom Info & Action Bar */}
            <div className="mt-3 flex items-center gap-4 px-4 py-2.5 bg-surface/90 rounded-card border border-line shadow-xl max-w-xl w-full">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-fg font-medium truncate">{previewItem.name}</p>
                <div className="flex items-center gap-2 text-[11px] text-fg-muted mt-0.5">
                  <span>{previewItem.formattedSize}</span>
                  <span>•</span>
                  <span>{previewItem.date}</span>
                </div>
              </div>

              {/* Download Button */}
              <button
                onClick={handlePreviewDownloadClick}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-all shrink-0 ${
                  downloadSuccess
                    ? 'bg-success/20 text-success border-success/35'
                    : autoSaveWhenLoaded
                    ? 'bg-raised text-fg-secondary border-line-strong'
                    : 'bg-accent hover:bg-accent-hover text-accent-fg border-transparent shadow-sm'
                }`}
              >
                {downloadSuccess ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-success" />
                    <span>Saved!</span>
                  </>
                ) : autoSaveWhenLoaded ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving when ready...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
