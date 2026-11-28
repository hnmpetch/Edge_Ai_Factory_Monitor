import React from 'react';
import { Fan, Gauge, Thermometer } from 'lucide-react';
import { Language, MACHINE_CAPABILITIES, MachineCategory } from '../data/platformData';

interface CapabilitiesSectionProps {
  language: Language;
}

const MACHINE_ICONS: Record<Exclude<MachineCategory, 'all'>, React.ReactNode> = {
  motors: <Gauge className="w-5 h-5 text-[#0891B2] dark:text-[#22D3EE]" aria-hidden="true" />,
  pumps: <Thermometer className="w-5 h-5 text-[#0891B2] dark:text-[#22D3EE]" aria-hidden="true" />,
  fans: <Fan className="w-5 h-5 text-[#0891B2] dark:text-[#22D3EE]" aria-hidden="true" />,
};

export const CapabilitiesSection: React.FC<CapabilitiesSectionProps> = ({ language }) => {
  return (
    <section id="capabilities" aria-labelledby="capabilities-heading" className="scroll-mt-20 space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold tracking-wider uppercase text-[#0891B2] dark:text-[#22D3EE]">
            {language === 'th'
              ? '01 · ขีดความสามารถการเฝ้าติดตามเครื่องจักรหลายประเภท'
              : '01 · Multi-Machine Platform Capabilities'}
          </p>
          <h2
            id="capabilities-heading"
            className="mt-1 text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight"
          >
            {language === 'th'
              ? 'แพลตฟอร์มรวมศูนย์สำหรับเครื่องจักรหมุนในโรงงาน'
              : 'Unified Edge Monitoring Across Rotating Assets'}
          </h2>
        </div>
      </div>

      {/* 3-Column Machine Capabilities Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {MACHINE_CAPABILITIES.map((machine) => {
          return (
            <article
              key={machine.id}
              className="sakai-card text-left p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] border border-[#CBD5E1] dark:border-[#334155] flex items-center justify-center shrink-0">
                    {MACHINE_ICONS[machine.id]}
                  </div>
                  <span className="font-mono tabular-nums text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                    {machine.channelCount} {language === 'th' ? 'ช่องสัญญาณ' : 'Channels'}
                  </span>
                </div>

                <h3 className="mt-4 text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  {machine.title[language]}
                </h3>
                <p className="mt-0.5 text-sm font-medium text-[#0891B2] dark:text-[#22D3EE]">
                  {machine.subtitle[language]}
                </p>

                <p className="mt-3 text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                  {machine.description[language]}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-2 text-xs">
                <span className="text-[#475569] dark:text-[#94A3B8] truncate">
                  {machine.sensors.map((s) => s[language]).join(' · ')}
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#0F172A] dark:text-[#F1F5F9] shrink-0">
                  {machine.keyMetricValue}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
