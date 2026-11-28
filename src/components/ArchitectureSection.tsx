import React, { useState } from 'react';
import { ArrowRight, BrainCircuit, Cpu, Radio, Sliders } from 'lucide-react';
import { ARCHITECTURE_STAGES, Language } from '../data/platformData';

interface ArchitectureSectionProps {
  language: Language;
}

const STAGE_ICONS: Record<string, React.ReactNode> = {
  sensing: <Radio className="w-4 h-4" aria-hidden="true" />,
  'edge-control': <Cpu className="w-4 h-4" aria-hidden="true" />,
  actuation: <Sliders className="w-4 h-4" aria-hidden="true" />,
  'host-ai': <BrainCircuit className="w-4 h-4" aria-hidden="true" />,
};

const FLOW_ARROWS = [
  'PCNT + 12-bit ADC',
  '500 Hz Duty u(k)',
  'WebSerial / HTTP SSE',
];

export const ArchitectureSection: React.FC<ArchitectureSectionProps> = ({ language }) => {
  const [activeStageId, setActiveStageId] = useState<string>('sensing');
  const [hostTransport, setHostTransport] = useState<'webserial' | 'http-sse'>('webserial');

  const activeStage =
    ARCHITECTURE_STAGES.find((s) => s.id === activeStageId) ?? ARCHITECTURE_STAGES[0];

  return (
    <section id="architecture" aria-labelledby="architecture-heading" className="scroll-mt-20 space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold tracking-wider uppercase text-[#0891B2] dark:text-[#22D3EE]">
            {language === 'th'
              ? '02 · สถาปัตยกรรมระบบแบบโต้ตอบ'
              : '02 · Interactive System Architecture'}
          </p>
          <h2
            id="architecture-heading"
            className="mt-1 text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight"
          >
            {language === 'th'
              ? 'โครงสร้างการไหลของสัญญาณตั้งแต่ Edge จนถึง AI บนโฮสต์'
              : 'Deterministic Edge Control to Host AI Pipeline'}
          </h2>
        </div>
        <p className="text-sm text-[#475569] dark:text-[#94A3B8] max-w-md">
          {language === 'th'
            ? 'สำรวจฮาร์ดแวร์และอัลกอริทึมทั้ง 4 ขั้นตอน ตั้งแต่การอ่านค่าเพลาจนถึงการประมาณค่า Kalman'
            : 'Inspect each hardware and algorithmic stage from shaft quadrature sensing to Kalman state estimation.'}
        </p>
      </div>

      {/* Main Sakai Architecture Container */}
      <div className="sakai-card overflow-hidden">
        {/* 4-Stage Pipeline Tabs */}
        <div
          role="tablist"
          aria-label={language === 'th' ? 'ขั้นตอนสถาปัตยกรรมระบบ 4 ขั้นตอน' : 'System Architecture Pipeline Stages'}
          className="flex items-stretch overflow-x-auto border-b border-[#CBD5E1] dark:border-[#1E293B] bg-[#F1F5F9] dark:bg-[#1E293B]"
        >
          {ARCHITECTURE_STAGES.map((stage) => {
            const isActive = stage.id === activeStage.id;
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`panel-${stage.id}`}
                id={`tab-${stage.id}`}
                onClick={() => setActiveStageId(stage.id)}
                className={`flex-1 min-w-[175px] px-5 py-3.5 text-left transition-colors border-b-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0891B2] whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-white dark:bg-[#111827] border-[#0891B2] dark:border-[#22D3EE] text-[#0F172A] dark:text-[#F8FAFC]'
                    : 'border-transparent text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] hover:bg-white/60 dark:hover:bg-[#111827]/60'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-mono tabular-nums font-semibold">
                  <span className={isActive ? 'text-[#0891B2] dark:text-[#22D3EE]' : 'text-[#475569] dark:text-[#94A3B8]'}>
                    {stage.stepNumber}.
                  </span>
                  <span className="truncate font-sans text-sm">{stage.shortTitle[language]}</span>
                </div>
                <div className="mt-0.5 text-[11px] font-mono tabular-nums text-[#475569] dark:text-[#94A3B8] truncate">
                  {stage.signalRate[language]}
                </div>
              </button>
            );
          })}
        </div>

        {/* Interactive Horizontal Signal Flow Panel */}
        <div className="p-5 sm:p-6 bg-[#F8FAFC] dark:bg-[#0B1120] border-b border-[#E2E8F0] dark:border-[#1E293B]">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
              {language === 'th'
                ? 'แผนภาพการไหลของสัญญาณแบบวงปิด (คลิกเพื่อดูรายละเอียด)'
                : 'Interactive Closed-Loop Signal Flow'}
            </span>
            <span className="text-xs font-mono tabular-nums text-[#0891B2] dark:text-[#22D3EE] font-medium">
              {language === 'th' ? 'ขั้นตอนที่เลือก:' : 'Active Stage:'} {activeStage.stepNumber} / 04
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] items-center gap-2.5">
            {ARCHITECTURE_STAGES.map((stage, index) => {
              const isSelected = stage.id === activeStage.id;
              return (
                <React.Fragment key={stage.id}>
                  <button
                    type="button"
                    onClick={() => setActiveStageId(stage.id)}
                    className={`w-full text-left px-4 py-3 rounded-lg border transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0891B2] ${
                      isSelected
                        ? 'bg-white dark:bg-[#1E293B] border-[#0891B2] dark:border-[#22D3EE] ring-1 ring-[#0891B2] dark:ring-[#22D3EE] shadow-xs'
                        : 'bg-white dark:bg-[#111827] border-[#CBD5E1] dark:border-[#334155] hover:border-[#94A3B8] dark:hover:border-[#475569]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          isSelected
                            ? 'text-[#0891B2] dark:text-[#22D3EE]'
                            : 'text-[#475569] dark:text-[#94A3B8]'
                        }`}
                      >
                        {STAGE_ICONS[stage.id]}
                        <span>
                          {stage.stepNumber}. {stage.shortTitle[language]}
                        </span>
                      </span>
                    </div>
                    <div className="mt-1.5 text-xs font-mono tabular-nums text-[#0F172A] dark:text-[#F1F5F9] truncate">
                      {stage.hardwareOrProtocol}
                    </div>
                  </button>

                  {index < ARCHITECTURE_STAGES.length - 1 && (
                    <div className="flex lg:flex-col items-center justify-center gap-1 py-1 lg:py-0 px-1 text-[#475569] dark:text-[#94A3B8]">
                      <ArrowRight
                        className="w-4 h-4 text-[#0891B2] dark:text-[#22D3EE] rotate-90 lg:rotate-0 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-[10px] font-mono tabular-nums text-[#475569] dark:text-[#94A3B8] whitespace-nowrap">
                        {FLOW_ARROWS[index]}
                      </span>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Active Stage Specification Panel */}
        <div
          role="tabpanel"
          id={`panel-${activeStage.id}`}
          aria-labelledby={`tab-${activeStage.id}`}
          className="p-5 sm:p-6 bg-white dark:bg-[#111827]"
        >
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-[#E2E8F0] dark:border-[#1E293B]">
            <div className="max-w-2xl">
              <h3 className="text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {activeStage.title[language]}
              </h3>
              <p className="mt-2 text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                {activeStage.summary[language]}
              </p>
            </div>

            <div className="flex flex-col sm:items-end gap-1 shrink-0">
              <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                {language === 'th' ? 'อัตราสัญญาณ / บัส' : 'Stage Timing / Bus'}
              </span>
              <span className="font-mono tabular-nums text-sm font-semibold text-[#0891B2] dark:text-[#22D3EE]">
                {activeStage.signalRate[language]}
              </span>
            </div>
          </div>

          {/* Stage Modules Grid */}
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeStage.components.map((comp) => (
              <div
                key={comp.name.en}
                className="p-4 rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] flex flex-col justify-between gap-2"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <h4 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                    {comp.name[language]}
                  </h4>
                  <span className="font-mono tabular-nums text-xs font-medium text-[#0891B2] dark:text-[#22D3EE] whitespace-nowrap shrink-0">
                    {comp.spec}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                  {comp.detail[language]}
                </p>
              </div>
            ))}
          </div>

          {/* Interactive Stage Telemetry Output / Host Transport Inspector */}
          <div className="mt-5 pt-4 border-t border-[#E2E8F0] dark:border-[#1E293B] flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8]">
              <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                {language === 'th' ? 'สัญญาณขาออก: ' : 'Signal Output: '}
              </span>
              <span>{activeStage.signalOutput[language]}</span>
            </div>

            {activeStage.id === 'host-ai' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                  {language === 'th' ? 'โปรโตคอลเชื่อมต่อ:' : 'Transport Spec:'}
                </span>
                <div className="inline-flex p-0.5 rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] border border-[#CBD5E1] dark:border-[#334155]">
                  <button
                    type="button"
                    onClick={() => setHostTransport('webserial')}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      hostTransport === 'webserial'
                        ? 'bg-white dark:bg-[#0F172A] text-[#0891B2] dark:text-[#22D3EE] shadow-xs'
                        : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    WebSerial (921.6k)
                  </button>
                  <button
                    type="button"
                    onClick={() => setHostTransport('http-sse')}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      hostTransport === 'http-sse'
                        ? 'bg-white dark:bg-[#0F172A] text-[#0891B2] dark:text-[#22D3EE] shadow-xs'
                        : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    HTTP Bearer + SSE
                  </button>
                </div>
              </div>
            )}
          </div>

          {activeStage.id === 'host-ai' && (
            <div className="mt-3 p-3.5 rounded-lg bg-[#0F172A] dark:bg-[#020617] border border-[#1E293B] text-[#F1F5F9] font-mono text-xs overflow-x-auto">
              {hostTransport === 'webserial' ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    navigator.serial.requestPort() → 921600 baud · 8N1 · binary frame [rpm, i_cs, v_in, kalman_rpm]
                  </span>
                  <span className="text-[#38BDF8] tabular-nums">500 Hz Direct USB-UART</span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    GET /api/telemetry/stream · Authorization: Bearer &lt;token&gt; · Accept: text/event-stream
                  </span>
                  <span className="text-[#38BDF8] tabular-nums">SSE + FFT Spectral Feed</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
