import React, { useMemo, useState } from 'react';
import {
  Battery,
  BatteryCharging,
  HardDrive,
  Cpu,
  RefreshCw,
  Power,
  Thermometer,
  Clock,
  Layers,
  AlertCircle,
} from 'lucide-react';
import { useStore } from '../../app/store';
import { Badge, Button, Card, CardHeader, Modal, Progress, StatusDot, cn } from '../kit';
import { Headset3D, detectHeadset } from '../headset';

const InfoTile: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
}> = ({ icon, label, value, mono }) => (
  <Card tone="inset" padding="none" className="p-3.5">
    <div className="flex items-center gap-2 text-xs text-fg-subtle mb-1 [&>svg]:w-3.5 [&>svg]:h-3.5">
      {icon}
      {label}
    </div>
    <p className={cn('text-sm font-semibold text-fg truncate', mono && 'font-mono')}>{value}</p>
  </Card>
);

export const StatusTab: React.FC = () => {
  const {
    deviceInfo,
    battery,
    storage,
    systemInfo,
    isLoadingStats,
    isRebooting,
    fetchStats,
    reboot,
  } = useStore();

  const [showRebootModal, setShowRebootModal] = useState(false);
  // Banner is available right after auth; systemInfo.model refines it once stats load.
  const headsetId = useMemo(
    () => detectHeadset(deviceInfo, systemInfo?.model),
    [deviceInfo, systemInfo?.model],
  );

  const batteryLevel = battery?.level ?? 0;
  const isCharging = battery?.isCharging ?? false;
  const temp = battery?.temperature ?? 0;

  return (
    <div className="space-y-6">
      {/* Device Header */}
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 overflow-hidden">
        <div className="flex items-center gap-5 min-w-0">
          <Headset3D
            state="connected"
            model={headsetId}
            className="w-44 h-28 -my-3 -ml-2 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-bold text-fg-strong">
                {systemInfo?.model || 'Meta Quest Device'}
              </h2>
              <Badge tone="success">
                <StatusDot tone="success" pulse className="w-1.5 h-1.5" />
                Connected
              </Badge>
            </div>
            <p
              className="text-xs text-fg-muted mt-1 font-mono truncate"
              title={deviceInfo ?? undefined}
            >
              {deviceInfo}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={() => fetchStats()}
            disabled={isLoadingStats}
            icon={<RefreshCw className={cn('w-3.5 h-3.5', isLoadingStats && 'animate-spin')} />}
          >
            Refresh
          </Button>
          <Button
            variant="danger-ghost"
            onClick={() => setShowRebootModal(true)}
            disabled={isRebooting}
            icon={<Power className="w-3.5 h-3.5" />}
          >
            Reboot
          </Button>
        </div>
      </Card>

      {/* Metric cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card>
          <CardHeader
            icon={isCharging ? <BatteryCharging className="text-success" /> : <Battery />}
            title="Battery"
            action={
              <Badge tone={isCharging ? 'success' : 'neutral'}>
                {battery?.statusText || (isCharging ? 'Charging' : 'Discharging')}
              </Badge>
            }
          />
          <div className="flex items-baseline gap-3 my-2">
            <span className="text-3xl font-bold tracking-tight text-fg-strong tabular">
              {battery ? `${batteryLevel}%` : '--'}
            </span>
            <span className="text-xs text-fg-muted flex items-center gap-1">
              <Thermometer className="w-3.5 h-3.5 text-fg-subtle" />
              {temp > 0 ? `${temp}°C` : 'Normal'}
            </span>
          </div>
          <Progress
            className="mt-4"
            label="Battery level"
            value={batteryLevel}
            min={5}
            tone={batteryLevel > 20 ? 'accent' : 'danger'}
          />
        </Card>

        <Card>
          <CardHeader
            icon={<HardDrive />}
            title="Storage (/sdcard)"
            action={<Badge>{storage ? `${storage.free} free` : '--'}</Badge>}
          />
          <div className="flex items-baseline gap-2 my-2">
            <span className="text-3xl font-bold tracking-tight text-fg-strong tabular">
              {storage ? `${storage.used}` : '--'}
            </span>
            <span className="text-xs text-fg-muted">used of {storage?.total || '--'}</span>
          </div>
          <Progress className="mt-4" label="Storage used" value={storage?.percent ?? 20} min={2} />
        </Card>
      </div>

      {/* System information */}
      <Card>
        <CardHeader icon={<Cpu />} title="System Information" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <InfoTile
            icon={<Layers />}
            label="Android Version"
            value={systemInfo?.androidVersion || 'Android'}
          />
          <InfoTile
            icon={<AlertCircle />}
            label="Build ID"
            value={systemInfo?.buildId || 'N/A'}
            mono
          />
          <InfoTile icon={<Clock />} label="Uptime" value={systemInfo?.uptime || '--'} />
        </div>
      </Card>

      <Modal
        open={showRebootModal}
        onClose={() => setShowRebootModal(false)}
        title="Reboot Headset?"
        icon={<Power />}
        iconClassName="text-danger"
        footer={
          <>
            <Button onClick={() => setShowRebootModal(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                setShowRebootModal(false);
                reboot();
              }}
            >
              Reboot Now
            </Button>
          </>
        }
      >
        <p className="text-xs text-fg-muted leading-relaxed">
          Your Meta Quest will restart now. The USB connection will be interrupted until the headset
          boots back up.
        </p>
      </Modal>
    </div>
  );
};
