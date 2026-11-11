import React from 'react';
import {
  Settings,
  FolderOpen,
  Package,
  RefreshCw,
  Activity,
  CheckCircle2,
  Info,
  ShieldAlert,
  AlertTriangle,
  Image,
  Glasses,
} from 'lucide-react';
import { useStore, type TabType } from './store';
import { StatusTab } from '../ui/tabs/StatusTab';
import { FilesTab } from '../ui/tabs/FilesTab';
import { AppsTab } from '../ui/tabs/AppsTab';
import { SettingsTab } from '../ui/tabs/SettingsTab';
import { MediaTab } from '../ui/tabs/MediaTab';
import { Alert, Button, Card, NavItem, NavSection, StatusDot, cn, type Tone } from '../ui/kit';
import { Headset3D } from '../ui/headset';

type NavEntry = { id: TabType; label: string; icon: React.ReactNode };

const NAV: { title: string; items: NavEntry[] }[] = [
  { title: 'Device', items: [{ id: 'status', label: 'Status', icon: <Activity /> }] },
  {
    title: 'Management',
    items: [
      { id: 'files', label: 'File Manager', icon: <FolderOpen /> },
      { id: 'media', label: 'Media Gallery', icon: <Image /> },
      { id: 'apps', label: 'Apps (APK)', icon: <Package /> },
      { id: 'settings', label: 'Settings', icon: <Settings /> },
    ],
  },
];

const STATUS_TONE: Record<string, { tone: Tone; pulse?: boolean }> = {
  connected: { tone: 'success' },
  connecting: { tone: 'warning', pulse: true },
  authorizing: { tone: 'warning', pulse: true },
  disconnected: { tone: 'danger' },
};

const SETUP_STEPS: React.ReactNode[] = [
  <>Open the <strong className="text-fg-secondary">Meta Horizon</strong> app on your phone.</>,
  <>Go to <strong className="text-fg-secondary">Menu &gt; Devices</strong> and select your headset.</>,
  <>Navigate to <strong className="text-fg-secondary">Headset Settings &gt; Developer Mode</strong>.</>,
  <>Toggle <strong className="text-fg-secondary">Developer Mode</strong> on.</>,
  <>Connect the headset to this PC using a USB cable.</>,
  <>
    Put on your headset and accept the{' '}
    <strong className="text-fg-secondary">"Allow USB debugging"</strong> prompt (check "Always allow
    from this computer" to avoid prompts in the future).
  </>,
];

export const App: React.FC = () => {
  const { status, activeTab, setActiveTab, connect, disconnect } = useStore();
  const isSupported = 'usb' in navigator;
  const isConnected = status === 'connected';
  const dot = STATUS_TONE[status] ?? STATUS_TONE.disconnected;

  return (
    <div className="min-h-screen flex bg-canvas bg-app-glow text-fg relative font-sans">
      {!isSupported && (
        <div className="absolute top-0 left-0 right-0 z-50 bg-danger/10 text-danger p-3 flex items-center justify-center gap-3 border-b border-danger/25 backdrop-blur-md">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <p className="text-sm font-medium">
            Your browser is not supported. WebUSB is required for this application to function.
            Please use a Chromium-based browser (like Google Chrome or Microsoft Edge).
          </p>
        </div>
      )}

      {/* Sidebar */}
      <nav className="w-64 shrink-0 bg-surface/80 backdrop-blur-xl border-r border-line p-4 flex flex-col gap-6">
        <div className="flex items-center gap-2.5 px-2 pt-1">
          <div className="w-8 h-8 rounded-lg bg-accent/15 border border-accent/25 flex items-center justify-center text-accent">
            <Glasses className="w-4 h-4" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold text-fg-strong">Quest Manager</div>
            <div className="text-[11px] text-fg-subtle">WebUSB · ADB</div>
          </div>
        </div>

        {NAV.map((section) => (
          <NavSection key={section.title} title={section.title}>
            {section.items.map((item) => (
              <NavItem
                key={item.id}
                icon={item.icon}
                label={item.label}
                active={isConnected && activeTab === item.id}
                disabled={!isConnected}
                onClick={() => setActiveTab(item.id)}
              />
            ))}
          </NavSection>
        ))}

        {/* Connection status */}
        <div className="mt-auto pt-4 border-t border-line">
          <div className="flex items-center justify-between px-3 h-10 bg-canvas/70 rounded-lg border border-line">
            <div className="flex items-center gap-2.5 text-xs text-fg-muted">
              <StatusDot tone={dot.tone} pulse={dot.pulse} />
              <span className="font-medium capitalize">{status}</span>
            </div>
            {isConnected && (
              <button
                onClick={disconnect}
                className="text-xs text-fg-subtle hover:text-danger transition-colors"
              >
                Disconnect
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* Content */}
      <main className="flex-1 p-6 overflow-y-auto">
        {isConnected ? (
          <div key={activeTab} className="max-w-5xl mx-auto mt-2 animate-fade-in">
            {activeTab === 'status' && <StatusTab />}
            {activeTab === 'files' && <FilesTab />}
            {activeTab === 'media' && <MediaTab />}
            {activeTab === 'apps' && <AppsTab />}
            {activeTab === 'settings' && <SettingsTab />}
          </div>
        ) : (
          <Card padding="none" className="max-w-2xl mx-auto mt-6 p-8">
            <div
              className={cn(
                'flex flex-col items-center justify-center px-10 pb-10 pt-2 border rounded-card mb-8 transition-colors duration-500 overflow-hidden',
                status === 'authorizing'
                  ? 'bg-warning/[0.06] border-warning/25'
                  : 'bg-canvas/60 border-line',
              )}
            >
              {/* Stays mounted across states so the model eases between them */}
              <Headset3D state={status} className="w-full max-w-md h-60 -mb-2" />

              {status === 'authorizing' ? (
                <>
                  <p className="font-medium text-base text-fg-strong mb-1 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-warning" />
                    Check your Headset
                  </p>
                  <p className="text-xs text-warning/80 text-center max-w-sm">
                    Please put on your headset and accept the{' '}
                    <strong>"Allow USB debugging"</strong> prompt to continue.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-medium text-base text-fg-strong mb-1">
                    {status === 'connecting' ? 'Connecting...' : 'Waiting for connection'}
                  </p>
                  <p className="text-xs text-fg-subtle mb-6 text-center max-w-sm">
                    Connect your headset via USB cable. Ensure it is powered on and awake.
                  </p>
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={connect}
                    disabled={status === 'connecting' || !isSupported}
                    icon={
                      <RefreshCw
                        className={cn('w-3.5 h-3.5', status === 'connecting' && 'animate-spin')}
                      />
                    }
                  >
                    {status === 'connecting' ? 'Connecting...' : 'Connect Device'}
                  </Button>
                </>
              )}
            </div>

            {/* Instructions */}
            <Card tone="inset" padding="lg">
              <h3 className="text-sm font-semibold text-fg mb-4 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-accent" />
                How to enable Developer Mode
              </h3>

              <Alert tone="accent" icon={<Info className="text-accent" />} className="mb-5">
                <p className="font-medium text-fg mb-0.5">Prerequisite: Developer Status</p>
                <p className="text-fg-muted">
                  Before the option appears in your app, you must register as a Meta developer and
                  verify your account. Go to the{' '}
                  <a
                    href="https://developers.meta.com/horizon/"
                    target="_blank"
                    rel="noreferrer"
                    className="text-accent underline underline-offset-2 font-medium hover:text-accent-hover"
                  >
                    Meta Horizon Developer Dashboard
                  </a>{' '}
                  to create your organization.
                </p>
              </Alert>

              <ol className="space-y-2.5 text-xs text-fg-muted leading-relaxed">
                {SETUP_STEPS.map((step, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="w-5 h-5 shrink-0 rounded-full bg-raised border border-line-strong text-[10px] font-semibold text-fg-secondary flex items-center justify-center tabular">
                      {i + 1}
                    </span>
                    <span className="pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
            </Card>
          </Card>
        )}
      </main>
    </div>
  );
};
