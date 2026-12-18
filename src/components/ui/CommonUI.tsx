import React, { useEffect, useState } from 'react';
import {
  Cpu,
  Mic,
  Monitor,
  PenTool,
  PlugZap,
  Projector,
  Tv,
  Video,
  Wifi,
  Wind,
  CalendarCheck2,
  AlertTriangle,
  X,
} from 'lucide-react';
import { BookingStatus } from '@/types';

export const CampusLogo: React.FC<{ darkText?: boolean; compact?: boolean }> = ({
  darkText = true,
  compact = false,
}) => (
  <div className="flex items-center gap-2.5 select-none">
    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-500/25">
      <CalendarCheck2 className="h-5 w-5" />
    </div>
    {!compact && (
      <div className="leading-tight">
        <span
          className={`text-base font-bold tracking-tight ${
            darkText ? 'text-slate-900 dark:text-white' : 'text-white'
          }`}
        >
          CampusSlot
        </span>
        <p
          className={`text-[10px] font-medium uppercase tracking-wider ${
            darkText ? 'text-slate-500 dark:text-slate-400' : 'text-indigo-200'
          }`}
        >
          KSIT Bengaluru
        </p>
      </div>
    )}
  </div>
);

export const EquipmentIcon: React.FC<{ name: string; className?: string }> = ({
  name,
  className = 'h-4 w-4',
}) => {
  switch (name) {
    case 'Wifi':
      return <Wifi className={className} />;
    case 'Projector':
      return <Projector className={className} />;
    case 'Wind':
      return <Wind className={className} />;
    case 'Monitor':
      return <Monitor className={className} />;
    case 'PenTool':
      return <PenTool className={className} />;
    case 'Mic':
      return <Mic className={className} />;
    case 'PlugZap':
      return <PlugZap className={className} />;
    case 'Tv':
      return <Tv className={className} />;
    case 'Cpu':
      return <Cpu className={className} />;
    case 'Video':
      return <Video className={className} />;
    default:
      return <Monitor className={className} />;
  }
};

export const BookingStatusBadge: React.FC<{ status: BookingStatus }> = ({ status }) => {
  const styles: Record<BookingStatus, string> = {
    pending:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
    approved:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
    rejected:
      'bg-red-50 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30',
    completed:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
    cancelled:
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    expired:
      'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  };

  const labels: Record<BookingStatus, string> = {
    pending: 'Pending Approval',
    approved: 'Approved',
    rejected: 'Rejected',
    completed: 'Completed',
    cancelled: 'Cancelled',
    expired: 'Expired',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          status === 'approved'
            ? 'bg-emerald-500'
            : status === 'pending'
            ? 'bg-amber-500'
            : status === 'rejected'
            ? 'bg-red-500'
            : status === 'completed'
            ? 'bg-indigo-500'
            : 'bg-slate-400'
        }`}
      />
      {labels[status]}
    </span>
  );
};

export const AnimatedCounter: React.FC<{ value: number; suffix?: string }> = ({
  value,
  suffix = '',
}) => {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const duration = 500;
    const from = 0;
    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (progress < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span>
      {display}
      {suffix}
    </span>
  );
};

export const SkeletonCard: React.FC = () => (
  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card animate-pulse dark:border-slate-800 dark:bg-slate-900">
    <div className="h-40 w-full rounded-xl bg-slate-200 dark:bg-slate-800" />
    <div className="mt-4 h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
    <div className="mt-2 h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
    <div className="mt-4 flex gap-2">
      <div className="h-8 flex-1 rounded-lg bg-slate-200 dark:bg-slate-800" />
      <div className="h-8 flex-1 rounded-lg bg-slate-200 dark:bg-slate-800" />
    </div>
  </div>
);

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                destructive
                  ? 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400'
                  : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
          </div>
          <button
            onClick={onCancel}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{description}</p>
        <div className="mt-6 flex justify-end gap-2.5">
          <button
            onClick={onCancel}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={`rounded-xl px-4 py-2 text-sm font-medium text-white shadow-sm ${
              destructive
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
