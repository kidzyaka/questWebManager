import React, { useState, useEffect, useCallback } from 'react';
import {
  Sliders,
  Power,
  Search,
  Bookmark,
  Sun,
  Battery,
  Code,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Play,
  RotateCcw,
  Trash2,
  X,
  Volume2,
} from 'lucide-react';
import { useStore } from '../../app/store';
import {
  SETTINGS_REGISTRY,
  SettingDefinition,
  SettingCategory,
} from '../../services/settingsRegistry';
import {
  SettingsSnapshot,
  SettingDiff,
  diffSettingsSnapshots,
} from '../../services/settings';
import type { RebootTarget } from '../../services/power';
import { Button } from '../kit';

export const SettingsTab: React.FC = () => {
  const { settingsService, reboot, shutdown, presets, savePreset, deletePreset } = useStore();

  const [activeSection, setActiveSection] = useState<'tweaks' | 'power' | 'inspector' | 'presets'>('tweaks');

  // --- TWEAKS STATE ---
  const [settingValues, setSettingValues] = useState<Record<string, string>>({});
  const [loadingValues, setLoadingValues] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ msg: string; isError: boolean } | null>(null);

  // --- POWER STATE ---
  const [powerModal, setPowerModal] = useState<{ type: 'reboot' | 'shutdown'; target?: RebootTarget } | null>(null);

  // --- INSPECTOR STATE ---
  const [snapshot1, setSnapshot1] = useState<SettingsSnapshot | null>(null);
  const [snapshot2, setSnapshot2] = useState<SettingsSnapshot | null>(null);
  const [diffResults, setDiffResults] = useState<SettingDiff[]>([]);
  const [inspectorLoading, setInspectorLoading] = useState(false);
  const [diffSearch, setDiffSearch] = useState('');

  // --- PRESETS STATE ---
  const [newPresetModal, setNewPresetModal] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [presetApplying, setPresetApplying] = useState(false);

  // Load all registered setting values
  const loadSettingsValues = useCallback(async () => {
    if (!settingsService) return;
    setLoadingValues(true);
    const values: Record<string, string> = {};

    await Promise.all(
      SETTINGS_REGISTRY.map(async (def) => {
        if (def.read) {
          try {
            values[def.id] = await def.read(settingsService);
          } catch (e) {
            console.warn(`Failed reading setting ${def.id}:`, e);
          }
        }
      })
    );

    setSettingValues(values);
    setLoadingValues(false);
  }, [settingsService]);

  useEffect(() => {
    loadSettingsValues();
  }, [loadSettingsValues]);

  // Handle setting write
  const handleSettingChange = async (def: SettingDefinition, newValue: string) => {
    if (!settingsService) return;
    setUpdatingId(def.id);
    setFeedback(null);

    // Optimistic UI update
    setSettingValues((prev) => ({ ...prev, [def.id]: newValue }));

    try {
      if (def.write) {
        await def.write(settingsService, newValue);
      }
      setFeedback({ msg: `${def.label} updated successfully`, isError: false });
    } catch (err: any) {
      setFeedback({ msg: `Failed updating ${def.label}: ${err.message}`, isError: true });
      if (def.read) {
        const current = await def.read(settingsService);
        setSettingValues((prev) => ({ ...prev, [def.id]: current }));
      }
    } finally {
      setUpdatingId(null);
    }
  };

  // Handle action button click (e.g. Volume up/down)
  const handleActionExecute = async (def: SettingDefinition) => {
    if (!settingsService || !def.execute) return;
    setUpdatingId(def.id);
    try {
      await def.execute(settingsService);
      setFeedback({ msg: `${def.label} executed`, isError: false });
    } catch (err: any) {
      setFeedback({ msg: `Error: ${err.message}`, isError: true });
    } finally {
      setUpdatingId(null);
    }
  };

  // Inspector handlers
  const handleCaptureSnapshot1 = async () => {
    if (!settingsService) return;
    setInspectorLoading(true);
    try {
      const snap = await settingsService.snapshot();
      setSnapshot1(snap);
      setSnapshot2(null);
      setDiffResults([]);
      setFeedback({ msg: 'Baseline snapshot recorded. Now toggle a setting in your headset.', isError: false });
    } catch (e: any) {
      setFeedback({ msg: `Snapshot error: ${e.message}`, isError: true });
    } finally {
      setInspectorLoading(false);
    }
  };

  const handleCaptureSnapshot2AndCompare = async () => {
    if (!settingsService || !snapshot1) return;
    setInspectorLoading(true);
    try {
      const snap2 = await settingsService.snapshot();
      setSnapshot2(snap2);
      const diffs = diffSettingsSnapshots(snapshot1, snap2);
      setDiffResults(diffs);
      setFeedback({
        msg: `Comparison complete: ${diffs.length} changed setting key(s) detected.`,
        isError: false,
      });
    } catch (e: any) {
      setFeedback({ msg: `Comparison error: ${e.message}`, isError: true });
    } finally {
      setInspectorLoading(false);
    }
  };

  // Presets handlers
  const handleSaveCurrentAsPreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetName.trim()) return;

    const valuesToSave: Record<string, string> = {};
    for (const def of SETTINGS_REGISTRY) {
      if (def.write && settingValues[def.id] !== undefined) {
        valuesToSave[def.id] = settingValues[def.id];
      }
    }

    savePreset(presetName.trim(), valuesToSave);
    setNewPresetModal(false);
    setPresetName('');
    setFeedback({ msg: 'Preset saved successfully', isError: false });
  };

  const handleApplyPreset = async (values: Record<string, string>) => {
    if (!settingsService) return;
    setPresetApplying(true);
    setFeedback(null);

    let successCount = 0;
    let failCount = 0;

    for (const [id, val] of Object.entries(values)) {
      const def = SETTINGS_REGISTRY.find((s) => s.id === id);
      if (def && def.write) {
        try {
          await def.write(settingsService, val);
          successCount++;
        } catch (e) {
          console.warn(`Failed applying setting ${id}:`, e);
          failCount++;
        }
      }
    }

    await loadSettingsValues();
    setPresetApplying(false);
    setFeedback({
      msg: `Preset applied (${successCount} updated${failCount > 0 ? `, ${failCount} failed` : ''})`,
      isError: failCount > 0,
    });
  };

  // Render Category of Tweaks
  const renderCategorySection = (cat: SettingCategory, title: string, icon: React.ReactNode) => {
    const list = SETTINGS_REGISTRY.filter((s) => s.category === cat);
    if (list.length === 0) return null;

    return (
      <div className="bg-surface border border-line rounded-card p-5 shadow-card space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-line text-fg font-medium text-xs uppercase tracking-wider">
          {icon}
          <span>{title}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {list.map((def) => {
            const currentVal = settingValues[def.id] ?? '';
            const isUpdating = updatingId === def.id;

            return (
              <div
                key={def.id}
                className="bg-canvas border border-line/80 rounded-lg p-3.5 flex flex-col justify-between"
              >
                <div className="mb-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-fg">{def.label}</span>
                    {isUpdating && (
                      <RefreshCw className="w-3 h-3 animate-spin text-fg-muted" />
                    )}
                  </div>
                  {def.description && (
                    <p className="text-[11px] text-fg-subtle mt-0.5 leading-relaxed">
                      {def.description}
                    </p>
                  )}
                </div>

                {/* Controls */}
                <div className="pt-1">
                  {def.type === 'toggle' && (
                    <button
                      type="button"
                      disabled={isUpdating || loadingValues}
                      onClick={() =>
                        handleSettingChange(def, currentVal === 'true' ? 'false' : 'true')
                      }
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        currentVal === 'true' ? 'bg-accent' : 'bg-raised'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full shadow transition duration-200 ease-in-out ${
                          currentVal === 'true'
                            ? 'translate-x-4 bg-surface'
                            : 'translate-x-0 bg-fg-muted'
                        }`}
                      />
                    </button>
                  )}

                  {def.type === 'slider' && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-fg-subtle font-mono">
                        <span>{def.min}</span>
                        <span className="text-fg font-semibold">{currentVal || def.min}</span>
                        <span>{def.max}</span>
                      </div>
                      <input
                        type="range"
                        min={def.min}
                        max={def.max}
                        step={def.step || 1}
                        value={currentVal || def.min || 0}
                        disabled={isUpdating || loadingValues}
                        onChange={(e) => handleSettingChange(def, e.target.value)}
                        className="w-full accent-neutral-200 cursor-pointer"
                      />
                    </div>
                  )}

                  {def.type === 'select' && (
                    <select
                      value={currentVal}
                      disabled={isUpdating || loadingValues}
                      onChange={(e) => handleSettingChange(def, e.target.value)}
                      className="w-full bg-surface border border-line-strong rounded-md px-2.5 py-1 text-xs text-fg focus:outline-none focus:border-fg-subtle"
                    >
                      {def.options?.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  )}

                  {def.type === 'action' && (
                    <Button
                      onClick={() => handleActionExecute(def)}
                      disabled={isUpdating}
                      variant="secondary" size="sm"
                    >
                      <Play className="w-3 h-3 text-fg-secondary" />
                      <span>{def.actionLabel || 'Trigger'}</span>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface border border-line p-2.5 rounded-card shadow-card">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setActiveSection('tweaks')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeSection === 'tweaks'
                ? 'bg-raised text-fg-strong border border-line-strong'
                : 'bg-canvas text-fg-muted hover:text-fg border border-line'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Quick Tweaks</span>
          </button>

          <button
            onClick={() => setActiveSection('power')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeSection === 'power'
                ? 'bg-raised text-fg-strong border border-line-strong'
                : 'bg-canvas text-fg-muted hover:text-fg border border-line'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>Power Controls</span>
          </button>

          <button
            onClick={() => setActiveSection('inspector')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeSection === 'inspector'
                ? 'bg-raised text-fg-strong border border-line-strong'
                : 'bg-canvas text-fg-muted hover:text-fg border border-line'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Inspector (Diff Tool)</span>
          </button>

          <button
            onClick={() => setActiveSection('presets')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeSection === 'presets'
                ? 'bg-raised text-fg-strong border border-line-strong'
                : 'bg-canvas text-fg-muted hover:text-fg border border-line'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Presets</span>
          </button>
        </div>

        {activeSection === 'tweaks' && (
          <Button
            onClick={loadSettingsValues}
            disabled={loadingValues}
            variant="secondary" size="sm"
          >
            <RefreshCw className={`w-3 h-3 ${loadingValues ? 'animate-spin text-fg-muted' : ''}`} />
            Refresh
          </Button>
        )}
      </div>

      {/* Toast Feedback */}
      {feedback && (
        <div
          className={`p-3 rounded-card border text-xs flex items-center justify-between ${
            feedback.isError
              ? 'bg-danger/10 border-danger/25 text-danger'
              : 'bg-surface border-line-strong text-fg'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.isError ? (
              <AlertTriangle className="w-4 h-4 shrink-0 text-danger" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-success" />
            )}
            <span>{feedback.msg}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* SECTION 1: TWEAKS */}
      {activeSection === 'tweaks' && (
        <div className="space-y-4">
          {renderCategorySection('display', 'Display & Brightness', <Sun className="w-3.5 h-3.5 text-fg-muted" />)}
          {renderCategorySection('power', 'Power & Sleep', <Battery className="w-3.5 h-3.5 text-fg-muted" />)}
          {renderCategorySection('developer', 'Developer & System', <Code className="w-3.5 h-3.5 text-fg-muted" />)}
          {renderCategorySection('audio_network', 'Sound & Connectivity', <Volume2 className="w-3.5 h-3.5 text-fg-muted" />)}
        </div>
      )}

      {/* SECTION 2: POWER CONTROLS */}
      {activeSection === 'power' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-surface border border-line p-5 rounded-card space-y-2.5">
            <div className="flex items-center gap-2 text-fg font-medium text-sm">
              <RotateCcw className="w-4 h-4 text-fg-muted" />
              <span>Standard Reboot</span>
            </div>
            <p className="text-xs text-fg-muted leading-relaxed">
              Gracefully reboots the Quest operating system. USB connection will drop momentarily.
            </p>
            <Button
              onClick={() => setPowerModal({ type: 'reboot', target: 'normal' })}
              variant="secondary" size="sm"
            >
              Reboot Headset
            </Button>
          </div>

          <div className="bg-surface border border-line p-5 rounded-card space-y-2.5">
            <div className="flex items-center gap-2 text-fg font-medium text-sm">
              <Power className="w-4 h-4 text-danger" />
              <span>Power Off (Shutdown)</span>
            </div>
            <p className="text-xs text-fg-muted leading-relaxed">
              Completely shuts down the headset. Headset must be turned back on manually via the physical button.
            </p>
            <Button
              onClick={() => setPowerModal({ type: 'shutdown' })}
              variant="danger" size="sm"
            >
              Turn Off Device
            </Button>
          </div>

          <div className="bg-surface border border-line p-5 rounded-card space-y-2.5">
            <div className="flex items-center gap-2 text-fg font-medium text-sm">
              <RotateCcw className="w-4 h-4 text-fg-muted" />
              <span>Reboot to Recovery</span>
            </div>
            <p className="text-xs text-fg-muted leading-relaxed">
              Restarts the device into Android Recovery (used for sideloading update firmware packages).
            </p>
            <Button
              onClick={() => setPowerModal({ type: 'reboot', target: 'recovery' })}
              variant="secondary" size="sm"
            >
              Reboot into Recovery
            </Button>
          </div>

          <div className="bg-surface border border-line p-5 rounded-card space-y-2.5">
            <div className="flex items-center gap-2 text-fg font-medium text-sm">
              <RotateCcw className="w-4 h-4 text-fg-muted" />
              <span>Reboot to Bootloader</span>
            </div>
            <p className="text-xs text-fg-muted leading-relaxed">
              Restarts into Fastboot/Bootloader mode (if supported on your device firmware).
            </p>
            <Button
              onClick={() => setPowerModal({ type: 'reboot', target: 'bootloader' })}
              variant="secondary" size="sm"
            >
              Reboot to Bootloader
            </Button>
          </div>
        </div>
      )}

      {/* SECTION 3: INSPECTOR (DIFF TOOL) */}
      {activeSection === 'inspector' && (
        <div className="space-y-5">
          <div className="bg-surface border border-line p-5 rounded-card shadow-card space-y-3">
            <div>
              <h3 className="text-sm font-bold text-fg flex items-center gap-2">
                <Search className="w-4 h-4 text-fg-muted" />
                Settings Inspector & Diff Tool
              </h3>
              <p className="text-xs text-fg-muted mt-1 max-w-2xl leading-relaxed">
                Discover undocumented Quest settings! Take a baseline snapshot, change any setting in your VR headset interface, then take a second snapshot to reveal the changed keys.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Button
                onClick={handleCaptureSnapshot1}
                disabled={inspectorLoading}
                variant="primary" size="sm"
              >
                {inspectorLoading && !snapshot1 ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  <span className="w-4 h-4 rounded-full bg-accent text-accent-fg flex items-center justify-center text-[10px] font-bold">1</span>
                )}
                <span>Capture Baseline</span>
              </Button>

              <Button
                onClick={handleCaptureSnapshot2AndCompare}
                disabled={inspectorLoading || !snapshot1}
                variant="secondary" size="sm"
              >
                {inspectorLoading && snapshot1 ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  <span className="w-4 h-4 rounded-full bg-overlay text-fg flex items-center justify-center text-[10px] font-bold">2</span>
                )}
                <span>Capture & Compare</span>
              </Button>

              {snapshot1 && (
                <span className="text-xs text-fg-subtle font-mono">
                  Baseline: {Object.keys(snapshot1.global).length + Object.keys(snapshot1.system).length + Object.keys(snapshot1.secure).length} keys
                </span>
              )}
            </div>
          </div>

          {/* Results Table */}
          {snapshot2 && (
            <div className="bg-surface border border-line rounded-card overflow-hidden shadow-card space-y-3 p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <h4 className="text-xs font-semibold text-fg">
                  Detected Setting Changes ({diffResults.length})
                </h4>

                <input
                  type="text"
                  value={diffSearch}
                  onChange={(e) => setDiffSearch(e.target.value)}
                  placeholder="Filter keys..."
                  className="bg-canvas border border-line rounded-lg px-2.5 py-1 text-xs text-fg placeholder-fg-subtle focus:outline-none focus:border-line-strong w-52"
                />
              </div>

              {diffResults.length === 0 ? (
                <p className="text-xs text-fg-subtle py-6 text-center">
                  No differences found between snapshots. Try toggling a setting on your headset and comparing again.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-fg-secondary">
                    <thead className="bg-canvas/60 text-[10px] uppercase tracking-wider text-fg-subtle border-b border-line">
                      <tr>
                        <th className="px-3.5 py-2">Category</th>
                        <th className="px-3.5 py-2">Key</th>
                        <th className="px-3.5 py-2">Old Value</th>
                        <th className="px-3.5 py-2">New Value</th>
                        <th className="px-3.5 py-2 text-right">Type</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line/60 font-mono text-[11px]">
                      {diffResults
                        .filter((d) => !diffSearch || d.key.toLowerCase().includes(diffSearch.toLowerCase()))
                        .map((diff) => (
                          <tr key={`${diff.category}_${diff.key}`} className="hover:bg-raised/40">
                            <td className="px-3.5 py-2 text-fg-subtle uppercase text-[10px]">
                              {diff.category}
                            </td>
                            <td className="px-3.5 py-2 text-fg font-medium">
                              {diff.key}
                            </td>
                            <td className="px-3.5 py-2 text-fg-subtle line-through">
                              {diff.oldValue || '--'}
                            </td>
                            <td className="px-3.5 py-2 text-success font-semibold">
                              {diff.newValue || '--'}
                            </td>
                            <td className="px-3.5 py-2 text-right font-sans">
                              <span
                                className={`text-[9px] px-2 py-0.5 rounded-full font-medium ${
                                  diff.type === 'modified'
                                    ? 'bg-warning/15 text-warning border border-warning/25'
                                    : diff.type === 'added'
                                    ? 'bg-success/15 text-success border border-success/25'
                                    : 'bg-danger/15 text-danger border border-danger/25'
                                }`}
                              >
                                {diff.type}
                              </span>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SECTION 4: PRESETS */}
      {activeSection === 'presets' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-surface border border-line p-4 rounded-card shadow-card">
            <div>
              <h4 className="text-xs font-bold text-fg">Saved Presets</h4>
              <p className="text-xs text-fg-muted">Quickly apply preconfigured settings to your Quest</p>
            </div>
            <Button
              onClick={() => setNewPresetModal(true)}
              variant="primary" size="sm"
            >
              + Save Current State
            </Button>
          </div>

          {presets.length === 0 ? (
            <div className="bg-surface border border-line p-8 rounded-card text-center text-fg-subtle text-xs">
              No saved presets yet. Click "+ Save Current State" to create your first configuration preset!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {presets.map((preset) => (
                <div
                  key={preset.id}
                  className="bg-surface border border-line rounded-card p-4 shadow-card space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <h5 className="font-semibold text-fg text-xs">{preset.name}</h5>
                    <button
                      onClick={() => deletePreset(preset.id)}
                      className="text-fg-subtle hover:text-danger transition-colors"
                      title="Delete Preset"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-[11px] text-fg-subtle">
                    {Object.keys(preset.values).length} setting(s) • Saved{' '}
                    {new Date(preset.timestamp).toLocaleDateString()}
                  </p>

                  <div className="pt-1 flex justify-end">
                    <Button
                      onClick={() => handleApplyPreset(preset.values)}
                      disabled={presetApplying}
                      variant="secondary" size="sm"
                    >
                      <Play className="w-3 h-3" />
                      <span>Apply Preset</span>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODAL: Power Confirmation */}
      {powerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in p-4">
          <div className="bg-surface border border-line rounded-card p-6 max-w-md w-full shadow-pop animate-pop-in space-y-4">
            <div className="flex items-center gap-2.5 text-danger">
              <Power className="w-5 h-5" />
              <h3 className="text-sm font-bold text-fg">
                {powerModal.type === 'shutdown' ? 'Shut Down Headset?' : `Reboot to ${powerModal.target || 'System'}?`}
              </h3>
            </div>
            <p className="text-xs text-fg-muted leading-relaxed">
              {powerModal.type === 'shutdown'
                ? 'Your Meta Quest will power off completely. You will need to press the physical power button on the headset to turn it back on.'
                : `Your headset will restart into ${powerModal.target || 'normal'} mode. USB communication will be interrupted during the boot process.`}
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                onClick={() => setPowerModal(null)}
                variant="secondary" size="sm"
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  const m = powerModal;
                  setPowerModal(null);
                  if (m.type === 'shutdown') {
                    shutdown();
                  } else {
                    reboot(m.target);
                  }
                }}
                variant="danger" size="sm"
              >
                Confirm
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Save Preset */}
      {newPresetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in p-4">
          <form
            onSubmit={handleSaveCurrentAsPreset}
            className="bg-surface border border-line rounded-card p-6 max-w-md w-full shadow-pop animate-pop-in space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-fg">Save Preset</h3>
              <button
                type="button"
                onClick={() => setNewPresetModal(false)}
                className="text-fg-subtle hover:text-fg-secondary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="text-xs text-fg-muted block mb-1.5">Preset Name</label>
              <input
                type="text"
                autoFocus
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="e.g. Max Battery"
                className="w-full bg-canvas border border-line rounded-lg px-3 py-2 text-xs text-fg focus:outline-none focus:border-line-strong"
              />
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                type="button"
                onClick={() => setNewPresetModal(false)}
                variant="secondary" size="sm"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!presetName.trim()}
                variant="primary" size="sm"
              >
                Save
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
