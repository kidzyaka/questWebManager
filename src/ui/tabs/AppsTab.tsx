import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Package,
  Search,
  Upload,
  Play,
  Square,
  Trash2,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useStore } from '../../app/store';
import type { AppPackage } from '../../services/pm';
import { Button } from '../kit';

export const AppsTab: React.FC = () => {
  const { pmService } = useStore();

  const [apps, setApps] = useState<AppPackage[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterType, setFilterType] = useState<'user' | 'system'>('user');
  const [searchQuery, setSearchQuery] = useState('');

  // Action states
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ msg: string; isError: boolean } | null>(null);

  // Install modal
  const [installing, setInstalling] = useState(false);
  const [installStage, setInstallStage] = useState<'uploading' | 'installing'>('uploading');
  const [installProgress, setInstallProgress] = useState(0);
  const [installFileName, setInstallFileName] = useState('');
  const [installResult, setInstallResult] = useState<{ success: boolean; message: string } | null>(null);

  // Uninstall confirm modal
  const [uninstallTarget, setUninstallTarget] = useState<AppPackage | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadApps = useCallback(async () => {
    if (!pmService) return;
    setLoading(true);
    setActionFeedback(null);
    try {
      const list = await pmService.listPackages();
      setApps(list);
    } catch (err: any) {
      console.error('Error listing packages:', err);
      setActionFeedback({ msg: err.message || 'Failed to list packages', isError: true });
    } finally {
      setLoading(false);
    }
  }, [pmService]);

  useEffect(() => {
    loadApps();
  }, [loadApps]);

  const handleInstallFile = async (file: File) => {
    if (!pmService) return;
    if (!file.name.toLowerCase().endsWith('.apk')) {
      alert('Only .apk files are supported for sideloading.');
      return;
    }

    setInstalling(true);
    setInstallResult(null);
    setInstallStage('uploading');
    setInstallProgress(0);
    setInstallFileName(file.name);

    try {
      const report = await pmService.installApk(file, file.name, (stage, pct) => {
        setInstallStage(stage);
        setInstallProgress(pct);
      });
      setInstallResult(report);
      if (report.success) {
        loadApps();
      }
    } catch (err: any) {
      setInstallResult({ success: false, message: err.message || 'Installation error' });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleLaunch = async (pkg: AppPackage) => {
    if (!pmService) return;
    setActionLoading(pkg.packageName);
    try {
      await pmService.launch(pkg.packageName);
      setActionFeedback({ msg: `Launched ${pkg.packageName}`, isError: false });
    } catch (err: any) {
      setActionFeedback({ msg: `Failed to launch: ${err.message}`, isError: true });
    } finally {
      setActionLoading(null);
    }
  };

  const handleForceStop = async (pkg: AppPackage) => {
    if (!pmService) return;
    setActionLoading(pkg.packageName);
    try {
      await pmService.forceStop(pkg.packageName);
      setActionFeedback({ msg: `Stopped ${pkg.packageName}`, isError: false });
    } catch (err: any) {
      setActionFeedback({ msg: `Failed to stop: ${err.message}`, isError: true });
    } finally {
      setActionLoading(null);
    }
  };

  const handleUninstall = async () => {
    if (!pmService || !uninstallTarget) return;
    setActionLoading(uninstallTarget.packageName);
    try {
      await pmService.uninstall(uninstallTarget.packageName, uninstallTarget.isSystem);
      setUninstallTarget(null);
      setActionFeedback({
        msg: `Uninstalled ${uninstallTarget.packageName}`,
        isError: false,
      });
      loadApps();
    } catch (err: any) {
      setActionFeedback({ msg: `Uninstall failed: ${err.message}`, isError: true });
    } finally {
      setActionLoading(null);
    }
  };

  // Filter list
  const filteredApps = apps.filter((app) => {
    if (filterType === 'user' && app.isSystem) return false;
    if (filterType === 'system' && !app.isSystem) return false;
    if (searchQuery.trim()) {
      return app.packageName.toLowerCase().includes(searchQuery.toLowerCase());
    }
    return true;
  });

  const userAppsCount = apps.filter((a) => !a.isSystem).length;
  const systemAppsCount = apps.filter((a) => a.isSystem).length;

  return (
    <div className="space-y-4">
      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        accept=".apk"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleInstallFile(e.target.files[0]);
          }
        }}
        className="hidden"
      />

      {/* Toolbar & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface border border-line p-3 rounded-card shadow-card">
        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setFilterType('user')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 ${
              filterType === 'user'
                ? 'bg-raised text-fg-strong border border-line-strong'
                : 'bg-canvas text-fg-muted hover:text-fg border border-line'
            }`}
          >
            <span>User Apps</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-surface text-fg-secondary">
              {userAppsCount}
            </span>
          </button>

          <button
            onClick={() => setFilterType('system')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 ${
              filterType === 'system'
                ? 'bg-raised text-fg-strong border border-line-strong'
                : 'bg-canvas text-fg-muted hover:text-fg border border-line'
            }`}
          >
            <span>System Apps</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-surface text-fg-secondary">
              {systemAppsCount}
            </span>
          </button>
        </div>

        {/* Search & Actions */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-fg-subtle absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search packages..."
              className="bg-canvas border border-line rounded-lg pl-8 pr-3 py-1.5 text-xs text-fg placeholder-fg-subtle focus:outline-none focus:border-line-strong w-44 sm:w-56"
            />
          </div>

          <button
            onClick={loadApps}
            title="Refresh list"
            className="p-2 bg-raised hover:bg-overlay text-fg-secondary rounded-lg border border-line-strong transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-fg-muted' : ''}`} />
          </button>

          <Button
            onClick={() => fileInputRef.current?.click()}
            variant="primary" size="sm"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Install APK</span>
          </Button>
        </div>
      </div>

      {/* Action Toast Feedback */}
      {actionFeedback && (
        <div
          className={`p-3 rounded-card border text-xs flex items-center justify-between ${
            actionFeedback.isError
              ? 'bg-danger/10 border-danger/25 text-danger'
              : 'bg-success/10 border-success/25 text-success'
          }`}
        >
          <span>{actionFeedback.msg}</span>
          <button onClick={() => setActionFeedback(null)} className="opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Apps Table */}
      <div className="bg-surface border border-line rounded-card overflow-hidden shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-fg-secondary">
            <thead className="bg-canvas/60 text-[10px] uppercase tracking-wider text-fg-subtle border-b border-line">
              <tr>
                <th className="px-5 py-3">Application</th>
                <th className="px-5 py-3 w-56">Path</th>
                <th className="px-5 py-3 w-36 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {loading && apps.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-5 py-8 text-center text-fg-subtle">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-fg-muted" />
                    Loading applications...
                  </td>
                </tr>
              ) : filteredApps.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-5 py-8 text-center text-fg-subtle">
                    No applications found
                  </td>
                </tr>
              ) : (
                filteredApps.map((app) => (
                  <tr key={app.packageName} className="hover:bg-raised/40 transition-colors group">
                    <td className="px-5 py-2.5 flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          app.isSystem
                            ? 'bg-raised text-fg-subtle'
                            : 'bg-raised text-fg-secondary border border-line-strong'
                        }`}
                      >
                        <Package className="w-4 h-4" />
                      </div>
                      <div className="truncate max-w-sm sm:max-w-md">
                        <p className="font-medium text-fg group-hover:text-fg-strong transition-colors truncate text-xs">
                          {app.packageName}
                        </p>
                        <span className="text-[9px] uppercase font-medium text-fg-subtle">
                          {app.isSystem ? 'System' : 'Third-Party'}
                        </span>
                      </div>
                    </td>

                    <td className="px-5 py-2.5 text-[11px] text-fg-subtle font-mono truncate max-w-xs">
                      {app.apkPath}
                    </td>

                    <td className="px-5 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleLaunch(app)}
                          disabled={actionLoading === app.packageName}
                          title="Launch on headset"
                          className="p-1 hover:bg-raised text-fg-muted hover:text-fg-strong rounded transition-colors"
                        >
                          <Play className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleForceStop(app)}
                          disabled={actionLoading === app.packageName}
                          title="Force stop"
                          className="p-1 hover:bg-raised text-fg-muted hover:text-warning rounded transition-colors"
                        >
                          <Square className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setUninstallTarget(app)}
                          disabled={actionLoading === app.packageName}
                          title={app.isSystem ? 'Hide system app' : 'Uninstall app'}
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

      {/* APK Installation Modal */}
      {installing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in p-4">
          <div className="bg-surface border border-line rounded-card p-6 max-w-md w-full shadow-pop animate-pop-in space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Package className="w-5 h-5 text-fg-secondary" />
                <div>
                  <h3 className="text-sm font-bold text-fg">APK Sideload</h3>
                  <p className="text-xs text-fg-muted truncate max-w-xs">{installFileName}</p>
                </div>
              </div>
              {installResult && (
                <button
                  onClick={() => setInstalling(false)}
                  className="text-fg-subtle hover:text-fg-secondary"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {!installResult ? (
              <div className="space-y-2.5 py-1">
                <div className="flex justify-between text-xs text-fg-muted">
                  <span className="flex items-center gap-2">
                    <RefreshCw className="w-3 h-3 animate-spin text-fg-secondary" />
                    {installStage === 'uploading'
                      ? 'Uploading APK to headset...'
                      : 'Installing on device...'}
                  </span>
                  <span>{installStage === 'uploading' ? `${installProgress}%` : ''}</span>
                </div>
                <div className="w-full bg-canvas rounded-full h-2 overflow-hidden border border-line">
                  <div
                    className="h-2 rounded-full bg-accent transition-all duration-200"
                    style={{
                      width: installStage === 'uploading' ? `${installProgress}%` : '100%',
                    }}
                  ></div>
                </div>
              </div>
            ) : (
              <div
                className={`p-3.5 rounded-lg text-xs border space-y-2 ${
                  installResult.success
                    ? 'bg-success/10 border-success/35 text-success'
                    : 'bg-danger/10 border-danger/35 text-danger'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold">
                  {installResult.success ? (
                    <CheckCircle2 className="w-4 h-4 text-success" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-danger" />
                  )}
                  <span>{installResult.success ? 'Success' : 'Error'}</span>
                </div>
                <p className="text-fg-secondary break-words">{installResult.message}</p>
                <div className="flex justify-end pt-1">
                  <Button
                    onClick={() => setInstalling(false)}
                    variant="secondary" size="sm"
                  >
                    Done
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Uninstall Confirmation Modal */}
      {uninstallTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in p-4">
          <div className="bg-surface border border-line rounded-card p-6 max-w-md w-full shadow-pop animate-pop-in space-y-4">
            <div className="flex items-center gap-2.5 text-danger">
              <Trash2 className="w-5 h-5" />
              <h3 className="text-sm font-bold text-fg">
                {uninstallTarget.isSystem ? 'Hide System App?' : 'Uninstall App?'}
              </h3>
            </div>
            <p className="text-xs text-fg-muted leading-relaxed">
              Are you sure you want to {uninstallTarget.isSystem ? 'hide' : 'uninstall'}{' '}
              <strong className="text-fg break-all">{uninstallTarget.packageName}</strong>?
              {uninstallTarget.isSystem &&
                ' (System apps will be disabled for the primary user).'}
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                onClick={() => setUninstallTarget(null)}
                variant="secondary" size="sm"
              >
                Cancel
              </Button>
              <Button
                onClick={handleUninstall}
                variant="danger" size="sm"
              >
                {uninstallTarget.isSystem ? 'Hide App' : 'Uninstall'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
