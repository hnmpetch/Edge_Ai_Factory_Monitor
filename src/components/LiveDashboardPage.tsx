import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Clock,
  Download,
  Play,
  Power,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Square,
  Terminal,
  Unplug,
  Users,
  WifiOff,
} from 'lucide-react';
import {
  CHART_MAX_VELOCITY_RAD_S,
  FAULT_FLAG_DEFS,
  PROFILE_KIND_LABEL,
} from '../data/dashboardData';
import { Language } from '../data/platformData';
import { useMachineSession, SESSION_DURATION_SEC } from '../hooks/useMachineSession';
import { LiveSparkline, VelocityTrackingChart } from './dashboard/LiveSparkline';
import { MotorRig3D } from './dashboard/MotorRig3D';
import { RotorDiagram, StatusLedArray } from './dashboard/RotorDiagram';

interface LiveDashboardPageProps {
  onBackToOverview: () => void;
  isDark: boolean;
  language: Language;
}

type DashboardTab = 'overview' | 'profiles' | 'log';

interface ConfirmDialogState {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
}

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatSignedReadout(value: number, decimals: number): string {
  const threshold = Math.pow(10, -decimals) * 0.5;
  if (Math.abs(value) < threshold) {
    return ` ${(0).toFixed(decimals)}`;
  }
  return `${value < 0 ? '-' : '+'}${Math.abs(value).toFixed(decimals)}`;
}

const DETACH_REASON_TEXT: Record<string, { en: string; th: string }> = {
  timeout: {
    en: '5-minute control session expired. The machine was stopped.',
    th: 'ครบเวลาควบคุม 5 นาที ระบบสั่งหยุดเครื่องแล้ว',
  },
  detach: {
    en: 'You released control. The machine was stopped.',
    th: 'คุณปล่อยการควบคุมแล้ว ระบบสั่งหยุดเครื่องแล้ว',
  },
  'connection-lost': {
    en: 'Your connection dropped. The machine was stopped.',
    th: 'การเชื่อมต่อขาดหาย ระบบสั่งหยุดเครื่องแล้ว',
  },
};

export const LiveDashboardPage: React.FC<LiveDashboardPageProps> = ({
  onBackToOverview,
  isDark,
  language,
}) => {
  const session = useMachineSession();
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [notice, setNotice] = useState<string>('');
  const [isDesktop3DViewport, setIsDesktop3DViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );

  const t = (en: string, th: string) => (language === 'th' ? th : en);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop3DViewport(e.matches);
    setIsDesktop3DViewport(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const isDisarmed = session.runState === 'DISARMED';
  const isArmed = session.runState === 'ARMED';
  const isRunning = session.runState === 'RUNNING';
  const isFault = session.runState === 'FAULT';
  const canControl = session.isController && session.machineReady;

  const sample = session.latestSample;
  const vinSeries = useMemo(
    () => session.historyBuffer.map((r) => r.supplyVoltageV),
    [session.historyBuffer]
  );
  const currentSeries = useMemo(
    () => session.historyBuffer.map((r) => r.currentA),
    [session.historyBuffer]
  );
  const activeFaultDefs = useMemo(
    () => FAULT_FLAG_DEFS.filter((f) => (session.faults & f.bit) !== 0),
    [session.faults]
  );
  const activeProfile =
    session.profiles.find((p) => p.profileId === session.runtimeProfileId) ?? session.profiles[0];

  const report = async (promise: Promise<{ ok: boolean; message: string }>) => {
    const result = await promise;
    setNotice(result.ok ? '' : result.message);
  };

  // Arm and Run are never automatic: each needs an explicit operator confirmation.
  const requestArmWithConfirmation = () => {
    if (!canControl) return;
    setConfirmDialog({
      title: t('Confirm Machine ARM', 'ยืนยันการเปิดใช้งานมอเตอร์ (ARM)'),
      body: t(
        'Arming permits motor power output through the VNH2SP30 H-bridge driver. Verify that the safety guard is secured, rotor clearance is clear, and the physical E-stop is within reach.',
        'การ ARM จะอนุญาตให้วงจรขับกำลัง VNH2SP30 จ่ายไฟเข้าสู่มอเตอร์ได้ กรุณาตรวจสอบว่าฝาครอบนิรภัยปิดสนิทและปุ่มหยุดฉุกเฉินพร้อมใช้งาน'
      ),
      confirmLabel: t('Confirm ARM', 'ยืนยัน ARM เครื่องจักร'),
      onConfirm: () => {
        void report(session.arm());
        setConfirmDialog(null);
      },
    });
  };

  const requestRunWithConfirmation = () => {
    if (!canControl || !isArmed || !activeProfile) return;
    setConfirmDialog({
      title: t('Confirm Motion Execution', 'ยืนยันการสั่งหมุนมอเตอร์'),
      body: t(
        `About to run profile "${activeProfile.name}". Confirm the enclosure is closed and the rotor load setup is secured.`,
        `กำลังจะเริ่มโปรไฟล์ "${activeProfile.name}" โปรดตรวจสอบความปลอดภัยรอบแท่นทดสอบ`
      ),
      confirmLabel: t('Start Run', 'เริ่มทำงาน (Start Run)'),
      onConfirm: () => {
        void report(session.run());
        setConfirmDialog(null);
      },
    });
  };

  const handleExportTelemetryCsv = () => {
    const rows = session.historyBuffer;
    if (rows.length === 0) return;
    const header =
      'timestamp_us,desired_velocity_rad_s,measured_velocity_rad_s,controller_output,current_a,supply_voltage_v,rotor_position_deg,encoder_count,state,faults';
    const body = rows
      .map(
        (r) =>
          `${r.timestampUs},${r.desiredVelocityRadS.toFixed(4)},${r.measuredVelocityRadS.toFixed(4)},${r.controllerOutput.toFixed(4)},${r.currentA.toFixed(3)},${r.supplyVoltageV.toFixed(3)},${r.rotorPositionDeg.toFixed(2)},${r.encoderCount},${r.state},${r.faults}`
      )
      .join('\n');
    const blob = new Blob([`${header}\n${body}\n`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `edge_ai_telemetry_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const timerPct = Math.max(0, Math.min(100, (session.sessionRemainingSec / SESSION_DURATION_SEC) * 100));
  const timerWarning = session.sessionRemainingSec <= 60;
  const machine = session.machine;
  const machineProblem = session.link === 'open' && machine && machine.status !== 'online';

  return (
    <div className="min-h-screen bg-[#E2E8F0] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9] pb-12 transition-colors duration-200">
      <div className="max-w-[1380px] mx-auto px-3 sm:px-6 lg:px-8 pt-5 space-y-5">
        {/* Session, link & safety header */}
        <section className="sakai-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onBackToOverview}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#0891B2] hover:text-[#0891B2] dark:hover:text-[#22D3EE] transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('Overview', 'กลับหน้าหลัก')}</span>
              </button>

              <div className="flex items-center gap-3">
                <StatusLedArray
                  runState={session.runState}
                  velocityRadS={sample.measuredVelocityRadS}
                  isDetached={!session.isController}
                />
                <div>
                  <h1 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {t('Live Machine Control Console', 'คอนโซลควบคุมเครื่องจักร (Live Control)')}
                  </h1>
                  <p className="text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
                    {session.link !== 'open'
                      ? t('Host server unreachable', 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้')
                      : `${machine?.simulated ? 'SIMULATED rig' : 'Rig'} · ${machine?.status ?? 'connecting'} · ${
                          machine?.baud ?? '-'
                        } baud · ${session.telemetryHz} Hz`}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              {/* Role / session box */}
              {session.isController && (
                <div
                  className={`flex items-center gap-3 px-3.5 py-2 rounded-lg border ${
                    timerWarning
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-400 dark:border-amber-700'
                      : 'bg-[#F8FAFC] dark:bg-[#0F172A] border-[#CBD5E1] dark:border-[#334155]'
                  }`}
                >
                  <Clock
                    className={`w-4 h-4 shrink-0 ${
                      timerWarning ? 'text-amber-600 dark:text-amber-400' : 'text-[#0891B2] dark:text-[#22D3EE]'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-[116px]">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#475569] dark:text-[#94A3B8]">
                      <span>{t('You control · 5-min', 'คุณควบคุมอยู่')}</span>
                      <span
                        className={`font-mono tabular-nums font-bold ${
                          timerWarning ? 'text-amber-700 dark:text-amber-400' : 'text-[#0F172A] dark:text-[#F8FAFC]'
                        }`}
                      >
                        {formatCountdown(session.sessionRemainingSec)}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full rounded-full bg-[#E2E8F0] dark:bg-[#334155] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${
                          timerWarning ? 'bg-amber-600' : 'bg-[#0891B2] dark:bg-[#22D3EE]'
                        }`}
                        style={{ width: `${timerPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {session.isWaiting && (
                <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  <Users className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {t(
                      `Waiting · position ${session.queuePosition} of ${session.queueLength}`,
                      `รอคิว · ลำดับที่ ${session.queuePosition} จาก ${session.queueLength}`
                    )}
                  </span>
                </div>
              )}

              {session.isController && (
                <button
                  type="button"
                  onClick={session.detach}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:border-rose-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Unplug className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('Release Control', 'ปล่อยการควบคุม')}</span>
                </button>
              )}

              {session.isIdle && (
                <button
                  type="button"
                  onClick={session.requestControl}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0891B2] text-white text-xs font-semibold hover:bg-[#0E7490] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('Request Control', 'ขอควบคุมเครื่อง')}</span>
                </button>
              )}

              {canControl && isDisarmed && (
                <button
                  type="button"
                  onClick={requestArmWithConfirmation}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Power className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('ARM Machine', 'ARM เครื่องจักร')}</span>
                </button>
              )}

              {canControl && isFault && (
                <button
                  type="button"
                  onClick={() => void report(session.clearFaults())}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('Clear Faults', 'ล้าง Fault')}</span>
                </button>
              )}

              {/* STOP is always visible and always enabled while the host is reachable. */}
              <button
                type="button"
                onClick={() => void report(session.stop())}
                disabled={session.link !== 'open'}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold shadow-sm ring-2 ring-rose-300/60 dark:ring-rose-900 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>{t('STOP & DISARM', 'หยุด & DISARM ทันที')}</span>
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums text-[#475569] dark:text-[#94A3B8]">
            <span>
              {machine?.build ? `Firmware ${machine.build}` : 'Firmware n/a'} ·{' '}
              {t('Zero-Index', 'Zero-Index')} #{sample.zeroIndexSequence}
            </span>
            <span>
              {t('Only one operator controls the machine at a time.', 'ควบคุมเครื่องได้ครั้งละหนึ่งคนเท่านั้น')}
            </span>
          </div>

          {notice && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-xs font-medium text-amber-900 dark:text-amber-200">
              {notice}
            </div>
          )}

          {activeFaultDefs.length > 0 && (
            <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-rose-800 dark:text-rose-200 text-xs sm:text-sm font-medium">
                <ShieldAlert className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                <span>
                  Active Faults: {activeFaultDefs.map((f) => `${f.name} (${f.label})`).join(', ')}
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Link / machine problems */}
        {session.link !== 'open' && (
          <section className="sakai-card p-5 flex items-center gap-3 border-rose-300 dark:border-rose-800">
            <WifiOff className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" aria-hidden="true" />
            <p className="text-sm text-[#0F172A] dark:text-[#F1F5F9]">
              {t(
                'Cannot reach the host server. Retrying every 2 seconds. If you were controlling the machine it has been stopped.',
                'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กำลังลองใหม่ทุก 2 วินาที หากคุณกำลังควบคุมเครื่องอยู่ ระบบได้สั่งหยุดเครื่องแล้ว'
              )}
            </p>
          </section>
        )}

        {machineProblem && machine && (
          <section className="sakai-card p-5 flex items-start gap-3 border-amber-300 dark:border-amber-800">
            <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm">
              <div className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                {machine.status === 'baud-mismatch'
                  ? t('Baud mismatch or port busy', 'Baud ไม่ตรงหรือพอร์ตถูกใช้งานอยู่')
                  : t(`Machine ${machine.status}`, `เครื่องจักร: ${machine.status}`)}
              </div>
              <p className="text-[#475569] dark:text-[#94A3B8]">{machine.detail}</p>
            </div>
          </section>
        )}

        {/* Queue / released banners: the live view below stays read-only */}
        {session.isWaiting && (
          <section className="sakai-card p-5 space-y-1">
            <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              {t('Another operator is controlling the machine', 'มีผู้ควบคุมเครื่องอยู่ในขณะนี้')}
            </h2>
            <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
              {t(
                `You are number ${session.queuePosition} in the queue. You can watch live telemetry, but controls are disabled. Control passes to you automatically when the operator finishes or disconnects. You will then need to ARM yourself.`,
                `คุณอยู่ลำดับที่ ${session.queuePosition} ของคิว ดูข้อมูลสดได้ แต่ปุ่มควบคุมถูกปิดไว้ เมื่อผู้ควบคุมเสร็จหรือหลุดการเชื่อมต่อ สิทธิ์จะส่งต่อให้อัตโนมัติ และคุณต้อง ARM เอง`
              )}
            </p>
          </section>
        )}

        {session.isIdle && (
          <section className="sakai-card p-6 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#F1F5F9] dark:bg-[#1E293B] border border-[#CBD5E1] dark:border-[#334155] flex items-center justify-center text-[#0891B2] dark:text-[#22D3EE]">
              <Unplug className="w-6 h-6" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              {t('Control released', 'ปล่อยการควบคุมแล้ว')}
            </h2>
            <p className="text-sm text-[#475569] dark:text-[#94A3B8] max-w-xl mx-auto">
              {session.detachedReason
                ? DETACH_REASON_TEXT[session.detachedReason]?.[language]
                : ''}{' '}
              {t(
                'Request control to join the queue again.',
                'กดขอควบคุมเพื่อเข้าคิวอีกครั้ง'
              )}
            </p>
            <button
              type="button"
              onClick={session.requestControl}
              className="px-5 py-2.5 rounded-lg bg-[#0891B2] text-white text-sm font-semibold hover:bg-[#0E7490] transition-colors cursor-pointer"
            >
              {t('Request Control', 'ขอควบคุมเครื่อง')}
            </button>
          </section>
        )}

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Live Control Console Sections"
          className="sakai-card p-1.5 flex items-center gap-1 overflow-x-auto"
        >
          {(
            [
              { id: 'overview', icon: <Activity className="w-4 h-4" />, en: 'Overview & Rotor', th: 'ภาพรวมและโรเตอร์' },
              { id: 'profiles', icon: <Play className="w-4 h-4" />, en: 'Profiles', th: 'โปรไฟล์' },
              { id: 'log', icon: <Terminal className="w-4 h-4" />, en: 'Activity Log', th: 'บันทึกการทำงาน' },
            ] as { id: DashboardTab; icon: React.ReactNode; en: string; th: string }[]
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0891B2] text-white shadow-xs'
                    : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]'
                }`}
              >
                {tab.icon}
                <span>{tab[language]}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-5">
          {activeTab === 'overview' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
                {/* 3D rig (position control by dragging is out of scope, so no onSetPositionTarget) */}
                <div className="hidden lg:flex xl:col-span-7 sakai-card p-4 sm:p-5 flex-col justify-between gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0] dark:border-[#1E293B]">
                    <div>
                      <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                        {t('3D Motor & Rotor Test Rig', 'แท่นทดสอบมอเตอร์ 3 มิติ (3D Motor Rig)')}
                      </h2>
                      <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                        {t('Mirrors the live rotor position and speed.', 'แสดงตำแหน่งและความเร็วโรเตอร์แบบสด')}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#0891B2] dark:text-[#22D3EE] whitespace-nowrap">
                      {((sample.rotorPositionDeg * Math.PI) / 180).toFixed(2)} rad ({sample.rotorPositionDeg.toFixed(0)}°)
                    </span>
                  </div>

                  {isDesktop3DViewport && (
                    <MotorRig3D
                      velocityRadS={sample.measuredVelocityRadS}
                      desiredVelocityRadS={sample.desiredVelocityRadS}
                      rotorPositionDeg={sample.rotorPositionDeg}
                      rotorLoads={session.rotorLoads}
                      bearingCondition={session.bearingCondition}
                      runState={session.runState}
                      isDetached={!session.isController}
                      isDark={isDark}
                      language={language}
                      selectedSlotId={0}
                    />
                  )}

                  <div className="text-xs text-[#475569] dark:text-[#94A3B8]">
                    Load Setting #{session.loadSettingId} · Bearing:{' '}
                    <strong
                      className={
                        session.bearingCondition === 'broken'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }
                    >
                      {session.bearingCondition === 'broken' ? 'Broken' : 'Good'}
                    </strong>
                  </div>
                </div>

                <div className="xl:col-span-5 flex flex-col gap-4">
                  {/* State + run controls */}
                  <div className="sakai-card p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E2E8F0] dark:border-[#1E293B]">
                      <div>
                        <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                          {t('Machine Control', 'ควบคุมเครื่องจักร')}
                        </h2>
                        <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                          {t('Profile', 'โปรไฟล์')}:{' '}
                          <strong>{activeProfile ? `#${activeProfile.profileId} ${activeProfile.name}` : 'n/a'}</strong>
                        </p>
                      </div>
                      <span
                        className={`text-xs font-mono font-bold px-2 py-1 rounded border whitespace-nowrap ${
                          isFault
                            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300'
                            : isRunning
                            ? 'bg-[#0891B2]/10 dark:bg-[#22D3EE]/15 border-[#0891B2]/40 text-[#0891B2] dark:text-[#22D3EE]'
                            : isArmed
                            ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300'
                            : 'bg-[#F8FAFC] dark:bg-[#1E293B] border-[#CBD5E1] dark:border-[#334155] text-[#475569] dark:text-[#CBD5E1]'
                        }`}
                      >
                        {session.runState}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={!canControl || !isDisarmed}
                        onClick={requestArmWithConfirmation}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Power className="w-4 h-4" aria-hidden="true" />
                        <span>{t('ARM', 'ARM')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!canControl || !isArmed || !activeProfile}
                        onClick={requestRunWithConfirmation}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#0891B2] hover:bg-[#0E7490] disabled:bg-slate-400 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                        <span>{t('Run Profile', 'RUN โปรไฟล์')}</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                      {t(
                        'ARM and RUN each ask for confirmation. STOP is always available at the top of the page.',
                        'ARM และ RUN ต้องยืนยันทุกครั้ง ปุ่ม STOP อยู่ด้านบนของหน้าตลอดเวลา'
                      )}
                    </p>
                  </div>

                  {/* Live telemetry cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 flex-1">
                    <div className="sakai-card p-3.5 flex flex-col justify-between min-w-0">
                      <div className="text-xs font-medium text-[#475569] dark:text-[#94A3B8] whitespace-nowrap truncate">
                        Measured Velocity
                      </div>
                      <div className="mt-1.5 flex items-baseline gap-1.5 text-xl font-mono tabular-nums font-bold text-[#0891B2] dark:text-[#22D3EE] whitespace-nowrap">
                        <span className="inline-block min-w-[7ch] text-right whitespace-pre">
                          {formatSignedReadout(sample.measuredVelocityRadS, 2)}
                        </span>
                        <span className="text-xs font-normal text-[#475569] dark:text-[#94A3B8] shrink-0">rad/s</span>
                      </div>
                      <div className="mt-1.5 text-xs font-mono tabular-nums text-[#475569] dark:text-[#94A3B8] whitespace-nowrap truncate">
                        {formatSignedReadout((sample.measuredVelocityRadS * 60) / (2 * Math.PI), 0)} RPM ·{' '}
                        {sample.rotorPositionDeg.toFixed(0).padStart(3, '0')}°
                      </div>
                    </div>

                    <div className="sakai-card p-3.5 flex flex-col justify-between min-w-0">
                      <div className="text-xs font-medium text-[#475569] dark:text-[#94A3B8] whitespace-nowrap truncate">
                        Desired Velocity
                      </div>
                      <div className="mt-1.5 flex items-baseline gap-1.5 text-xl font-mono tabular-nums font-bold text-[#0F172A] dark:text-[#F8FAFC] whitespace-nowrap">
                        <span className="inline-block min-w-[7ch] text-right whitespace-pre">
                          {formatSignedReadout(sample.desiredVelocityRadS, 2)}
                        </span>
                        <span className="text-xs font-normal text-[#475569] dark:text-[#94A3B8] shrink-0">rad/s</span>
                      </div>
                      <div className="mt-1.5 text-xs font-mono tabular-nums text-[#475569] dark:text-[#94A3B8] whitespace-nowrap truncate">
                        Enc {sample.encoderCount} ticks
                      </div>
                    </div>

                    <div className="sakai-card p-3.5 flex flex-col justify-between min-w-0">
                      <div className="text-xs font-medium text-[#475569] dark:text-[#94A3B8] whitespace-nowrap truncate">
                        Controller Output (PWM)
                      </div>
                      <div className="mt-1.5 flex items-baseline gap-1 text-xl font-mono tabular-nums font-bold text-[#0F172A] dark:text-[#F8FAFC] whitespace-nowrap">
                        <span className="inline-block min-w-[6ch] text-right whitespace-pre">
                          {formatSignedReadout(sample.controllerOutput * 100, 1)}
                        </span>
                        <span className="text-xs font-normal text-[#475569] dark:text-[#94A3B8] shrink-0">%</span>
                      </div>
                      <div className="mt-1.5 text-[11px] font-mono tabular-nums text-[#475569] dark:text-[#94A3B8] whitespace-nowrap truncate">
                        P {formatSignedReadout(sample.proportionalTerm, 3)} · I {formatSignedReadout(sample.integralTerm, 3)}
                      </div>
                    </div>

                    <div className="sakai-card p-3.5 flex flex-col justify-between min-w-0">
                      <div className="text-xs font-medium text-[#475569] dark:text-[#94A3B8] whitespace-nowrap truncate">
                        Machine State
                      </div>
                      <div
                        className={`mt-1.5 text-xl font-mono font-bold whitespace-nowrap ${
                          isDisarmed
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : isRunning
                            ? 'text-[#0891B2] dark:text-[#22D3EE]'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {session.runState}
                      </div>
                      <div className="mt-1.5 text-[11px] text-[#475569] dark:text-[#94A3B8] whitespace-nowrap truncate">
                        {isDisarmed ? 'Output inhibited' : isFault ? 'Fault latched' : 'Output enabled'}
                      </div>
                    </div>

                    <div className="sakai-card p-3.5 flex flex-col justify-between gap-2 min-w-0">
                      <div className="flex items-baseline justify-between gap-2 whitespace-nowrap">
                        <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8] truncate">Driver VIN</span>
                        <span className="text-base font-mono tabular-nums font-bold text-[#0F172A] dark:text-[#F8FAFC] shrink-0">
                          {sample.supplyVoltageV.toFixed(2)} V
                        </span>
                      </div>
                      <LiveSparkline
                        values={vinSeries}
                        color={isDark ? '#38BDF8' : '#0284C7'}
                        isDark={isDark}
                        label="Driver VIN"
                        unit="V"
                      />
                    </div>

                    <div className="sakai-card p-3.5 flex flex-col justify-between gap-2 min-w-0">
                      <div className="flex items-baseline justify-between gap-2 whitespace-nowrap">
                        <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8] truncate">Motor Current</span>
                        <span className="text-base font-mono tabular-nums font-bold text-[#0F172A] dark:text-[#F8FAFC] shrink-0">
                          {sample.currentA.toFixed(2)} A
                        </span>
                      </div>
                      <LiveSparkline
                        values={currentSeries}
                        color={isDark ? '#FBBF24' : '#D97706'}
                        isDark={isDark}
                        label="Motor Current"
                        unit="A"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
                <div className="xl:col-span-5 sakai-card p-4 sm:p-5 flex flex-col justify-between gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0] dark:border-[#1E293B]">
                    <div>
                      <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                        {t('2D Rotor Rig & 12-Slot Setup', 'ผังโรเตอร์ 2 มิติ (2D Rotor Rig)')}
                      </h2>
                      <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                        {t('Read from the machine. Load editing is not part of this console.', 'อ่านค่าจากเครื่องจักร (ไม่รองรับการแก้ไขในคอนโซลนี้)')}
                      </p>
                    </div>
                  </div>
                  <RotorDiagram
                    rotorLoads={session.rotorLoads}
                    rotorPositionDeg={sample.rotorPositionDeg}
                    selectedSlotId={0}
                    onSelectSlot={() => {}}
                    bearingCondition={session.bearingCondition}
                    onToggleBearing={() => {}}
                    canEdit={false}
                    language={language}
                  />
                </div>

                <div className="xl:col-span-7 sakai-card p-4 sm:p-5 flex flex-col justify-between gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                        Live Desired vs. Measured Velocity
                      </h2>
                      <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                        Solid cyan: measured · Dashed slate: desired · Buffered samples: {session.historyBuffer.length}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleExportTelemetryCsv}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] text-xs font-semibold hover:border-[#0891B2] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export CSV</span>
                    </button>
                  </div>
                  <VelocityTrackingChart
                    samples={session.historyBuffer}
                    maxVelocityRadS={CHART_MAX_VELOCITY_RAD_S}
                    isDark={isDark}
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'profiles' && (
            <div className="sakai-card p-5 space-y-4 max-w-3xl">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0] dark:border-[#1E293B]">
                <div>
                  <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                    {t('Stored Motion Profiles', 'โปรไฟล์การเคลื่อนที่ที่บันทึกไว้')}
                  </h2>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                    {t(
                      'Select a stored profile, ARM, then run it. Profiles are read from the machine and cannot be edited here.',
                      'เลือกโปรไฟล์ → ARM → RUN โปรไฟล์อ่านจากเครื่องจักรและแก้ไขไม่ได้ที่นี่'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!canControl || !isArmed || !activeProfile}
                  onClick={requestRunWithConfirmation}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#0891B2] hover:bg-[#0E7490] disabled:bg-slate-400 dark:disabled:bg-slate-700 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{t('Run Profile', 'RUN โปรไฟล์')}</span>
                </button>
              </div>

              {session.profiles.length === 0 && (
                <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
                  {t('No profiles received from the machine yet.', 'ยังไม่ได้รับโปรไฟล์จากเครื่องจักร')}
                </p>
              )}

              <div className="space-y-2">
                {session.profiles.map((prof) => {
                  const selected = prof.profileId === session.runtimeProfileId;
                  return (
                    <button
                      key={prof.profileId}
                      type="button"
                      disabled={!canControl || isRunning}
                      onClick={() => void report(session.selectProfile(prof.profileId))}
                      className={`w-full text-left p-3.5 rounded-lg border transition-colors flex items-center justify-between gap-3 disabled:cursor-not-allowed ${
                        canControl && !isRunning ? 'cursor-pointer' : 'opacity-80'
                      } ${
                        selected
                          ? 'bg-[#0891B2]/10 dark:bg-[#22D3EE]/15 border-[#0891B2] dark:border-[#22D3EE]'
                          : 'bg-[#F8FAFC] dark:bg-[#0F172A] border-[#CBD5E1] dark:border-[#334155]'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                          #{prof.profileId} · {prof.name}
                        </div>
                        <div className="text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
                          {PROFILE_KIND_LABEL[prof.kind] ?? `Kind ${prof.kind}`} · {(prof.durationMs / 1000).toFixed(1)} s
                          {prof.kind === 0 ? ` · target ${prof.targetVelocityRadS.toFixed(1)} rad/s` : ''}
                        </div>
                      </div>
                      {selected && (
                        <span className="text-[11px] font-semibold text-[#0891B2] dark:text-[#22D3EE]">
                          {t('Selected', 'เลือกอยู่')}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'log' && (
            <div className="sakai-card p-4 flex flex-col gap-3 max-w-4xl">
              <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0] dark:border-[#1E293B]">
                <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t('Activity Log', 'บันทึกการทำงาน')}
                </h2>
                <span className="font-mono text-[11px] text-[#475569] dark:text-[#94A3B8]">
                  {t('this browser session', 'เฉพาะเซสชันของเบราว์เซอร์นี้')}
                </span>
              </div>
              <div className="h-[420px] overflow-y-auto rounded-lg bg-[#0F172A] text-[#E2E8F0] p-3 font-mono text-[11px] space-y-2">
                {session.protocolLogs.map((log) => (
                  <div key={log.id} className="leading-relaxed border-b border-slate-800/70 pb-1.5">
                    <span className="text-slate-500">[{log.time}s] </span>
                    <span
                      className={
                        log.direction === 'TX'
                          ? 'text-[#38BDF8] font-semibold'
                          : log.direction === 'RX'
                          ? 'text-emerald-400 font-semibold'
                          : 'text-amber-400 font-semibold'
                      }
                    >
                      {log.direction}
                    </span>{' '}
                    <span>{log.message}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Operator safety confirmation modal (ARM and RUN) */}
      {confirmDialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-xs"
        >
          <div className="sakai-card max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h3 id="confirm-dialog-title" className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  {confirmDialog.title}
                </h3>
                <p className="mt-2 text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                  {confirmDialog.body}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#334155] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] cursor-pointer"
              >
                {t('Cancel', 'ยกเลิก')}
              </button>
              <button
                type="button"
                onClick={confirmDialog.onConfirm}
                className="px-4 py-2 rounded-lg bg-[#0891B2] text-white text-xs font-semibold hover:bg-[#0E7490] cursor-pointer"
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
