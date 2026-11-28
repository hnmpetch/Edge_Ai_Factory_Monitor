import React, { useEffect, useMemo, useState } from 'react';
import { Activity, Fan, Gauge, Search, Thermometer, Waves, X } from 'lucide-react';
import {
  Language,
  MACHINE_CAPABILITIES,
  MachineCategory,
  SENSOR_CHANNELS,
  SensorChannel,
  TELEMETRY_MODES,
  TelemetryMode,
} from '../data/platformData';

interface CapabilitiesSectionProps {
  telemetryMode: TelemetryMode;
  language: Language;
}

const MACHINE_ICONS: Record<Exclude<MachineCategory, 'all'>, React.ReactNode> = {
  motors: <Gauge className="w-5 h-5 text-[#0891B2] dark:text-[#22D3EE]" aria-hidden="true" />,
  pumps: <Thermometer className="w-5 h-5 text-[#0891B2] dark:text-[#22D3EE]" aria-hidden="true" />,
  fans: <Fan className="w-5 h-5 text-[#0891B2] dark:text-[#22D3EE]" aria-hidden="true" />,
};

export const CapabilitiesSection: React.FC<CapabilitiesSectionProps> = ({
  telemetryMode,
  language,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<MachineCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [tickPhase, setTickPhase] = useState(0);
  const [selectedChannelId, setSelectedChannelId] = useState<string>('CH-M01');

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const interval = window.setInterval(() => {
      setTickPhase((prev) => prev + 0.5);
    }, 500);

    return () => window.clearInterval(interval);
  }, []);

  const filteredChannels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SENSOR_CHANNELS.filter((ch) => {
      const matchesCat = selectedCategory === 'all' || ch.machineCategory === selectedCategory;
      const matchesQuery =
        !q ||
        ch.id.toLowerCase().includes(q) ||
        ch.sensorType.en.toLowerCase().includes(q) ||
        ch.sensorType.th.toLowerCase().includes(q) ||
        ch.machineName.en.toLowerCase().includes(q) ||
        ch.machineName.th.toLowerCase().includes(q) ||
        ch.interfaceBus.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [selectedCategory, searchQuery]);

  const selectedChannel: SensorChannel | undefined = useMemo(
    () => SENSOR_CHANNELS.find((c) => c.id === selectedChannelId) ?? filteredChannels[0],
    [selectedChannelId, filteredChannels]
  );

  const computeLiveReading = (
    ch: SensorChannel,
    index: number
  ): { value: string; status: 'nominal' | 'transient' | 'fault' } => {
    const wave = Math.sin(tickPhase * 1.4 + index * 0.9);
    if (telemetryMode === 'normal') {
      const val = ch.baseValue + wave * (ch.baseValue * 0.012);
      return { value: val.toFixed(ch.decimals), status: 'nominal' };
    }
    if (telemetryMode === 'step-response') {
      const stepFactor = Math.sin(tickPhase * 0.85) > 0 ? 1 : -0.35;
      const val = ch.baseValue + ch.stepDelta * stepFactor + wave * (Math.abs(ch.stepDelta) * 0.08);
      return { value: Math.max(0, val).toFixed(ch.decimals), status: 'transient' };
    }
    const spikePulse = Math.abs(Math.sin(tickPhase * 1.9 + index * 0.5));
    const val = ch.baseValue + (ch.anomalyValue - ch.baseValue) * (0.65 + 0.35 * spikePulse);
    return { value: val.toFixed(ch.decimals), status: 'fault' };
  };

  const handleCardToggle = (category: Exclude<MachineCategory, 'all'>) => {
    setSelectedCategory((prev) => (prev === category ? 'all' : category));
  };

  const activeModeLabel =
    TELEMETRY_MODES.find((m) => m.id === telemetryMode)?.label[language] ?? '';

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
        <p className="text-sm text-[#475569] dark:text-[#94A3B8] max-w-md">
          {language === 'th'
            ? 'คลิกเลือกประเภทเครื่องจักรด้านล่างเพื่อกรองช่องสัญญาณเซนเซอร์ในตารางแบบโต้ตอบ'
            : 'Select an asset class below to isolate its telemetry channels in the live sensor table.'}
        </p>
      </div>

      {/* 3-Column Machine Capabilities Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {MACHINE_CAPABILITIES.map((machine) => {
          const isSelected = selectedCategory === machine.id;
          return (
            <button
              key={machine.id}
              type="button"
              onClick={() => handleCardToggle(machine.id)}
              aria-pressed={isSelected}
              className={`sakai-card text-left p-6 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0891B2] flex flex-col justify-between ${
                isSelected
                  ? 'ring-2 ring-[#0891B2] border-[#0891B2] dark:ring-[#22D3EE] dark:border-[#22D3EE]'
                  : 'hover:border-[#94A3B8] dark:hover:border-[#334155]'
              }`}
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
            </button>
          );
        })}
      </div>

      {/* Interactive Sensor Channel Table (PrimeVue Sakai DataTable) */}
      <div className="sakai-card overflow-hidden">
        {/* Sakai DataTable Toolbar */}
        <div className="p-4 sm:p-5 border-b border-[#CBD5E1] dark:border-[#1E293B] bg-white dark:bg-[#111827] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Activity className="w-5 h-5 text-[#0891B2] dark:text-[#22D3EE] shrink-0" aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                {language === 'th'
                  ? 'ตารางช่องสัญญาณเซนเซอร์แบบโต้ตอบ'
                  : 'Interactive Sensor Channel Matrix'}
              </h3>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                {language === 'th'
                  ? `แสดง ${filteredChannels.length} จาก ${SENSOR_CHANNELS.length} ช่องสัญญาณ · ซิงโครไนซ์กับโหมด `
                  : `Showing ${filteredChannels.length} of ${SENSOR_CHANNELS.length} configured channels · Synced to `}
                <span className="font-mono font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                  {activeModeLabel}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Segmented Asset Filter */}
            <div
              role="group"
              aria-label={language === 'th' ? 'กรองตามประเภทเครื่องจักร' : 'Filter sensor channels by machine type'}
              className="inline-flex items-center p-1 bg-[#F1F5F9] dark:bg-[#1E293B] border border-[#CBD5E1] dark:border-[#334155] rounded-lg overflow-x-auto"
            >
              {(
                [
                  { id: 'all', en: 'All', th: 'ทั้งหมด' },
                  { id: 'motors', en: 'Motors', th: 'มอเตอร์' },
                  { id: 'pumps', en: 'Pumps', th: 'ปั๊มน้ำ' },
                  { id: 'fans', en: 'Fans', th: 'พัดลม' },
                ] as { id: MachineCategory; en: string; th: string }[]
              ).map((tab) => {
                const active = selectedCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelectedCategory(tab.id)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] shadow-xs border border-[#CBD5E1]/70 dark:border-[#334155]'
                        : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                    }`}
                  >
                    {tab[language]}
                  </button>
                );
              })}
            </div>

            {/* Live Channel Search */}
            <div className="relative min-w-[210px]">
              <Search
                className="w-4 h-4 text-[#475569] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={language === 'th' ? 'ค้นหาเซนเซอร์หรือบัส...' : 'Filter sensor or bus...'}
                aria-label={language === 'th' ? 'ค้นหาช่องสัญญาณเซนเซอร์' : 'Filter sensor channels'}
                className="w-full pl-9 pr-8 py-1.5 text-sm bg-white dark:bg-[#0F172A] border border-[#CBD5E1] dark:border-[#334155] rounded-lg text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#0891B2] focus:ring-1 focus:ring-[#0891B2]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={language === 'th' ? 'ล้างคำค้นหา' : 'Clear search'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white p-0.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Sakai Responsive Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F1F5F9] dark:bg-[#1E293B] border-b border-[#CBD5E1] dark:border-[#334155] text-xs font-semibold text-[#475569] dark:text-[#CBD5E1]">
                <th scope="col" className="py-3 px-4 whitespace-nowrap">
                  {language === 'th' ? 'รหัสช่อง' : 'Channel'}
                </th>
                <th scope="col" className="py-3 px-4 whitespace-nowrap">
                  {language === 'th' ? 'ประเภทเครื่องจักร' : 'Asset Class'}
                </th>
                <th scope="col" className="py-3 px-4 whitespace-nowrap">
                  {language === 'th' ? 'เซนเซอร์และบัส' : 'Sensor & Bus'}
                </th>
                <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">
                  {language === 'th' ? 'ความถี่สุ่ม' : 'Rate'}
                </th>
                <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">
                  {language === 'th' ? 'ค่าที่อ่านได้สด' : 'Live Reading'}
                </th>
                <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">
                  {language === 'th' ? 'ช่วงค่าปกติ' : 'Nominal Envelope'}
                </th>
                <th scope="col" className="py-3 px-4 whitespace-nowrap">
                  {language === 'th' ? 'สถานะ' : 'State'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] text-sm">
              {filteredChannels.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center">
                    <p className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                      {language === 'th'
                        ? 'ไม่พบช่องสัญญาณเซนเซอร์ที่ตรงกับตัวกรอง'
                        : 'No sensor channels match your active filters.'}
                    </p>
                    <p className="mt-1 text-xs text-[#475569] dark:text-[#94A3B8]">
                      {language === 'th'
                        ? 'รีเซ็ตตัวกรองประเภทเครื่องจักรหรือล้างคำค้นหาเพื่อดูทั้ง 10 ช่องสัญญาณ'
                        : 'Reset the asset category or clear the search query to inspect all 10 telemetry channels.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('all');
                        setSearchQuery('');
                      }}
                      className="mt-3 px-4 py-1.5 rounded-lg bg-[#0891B2] text-white text-xs font-semibold hover:bg-[#0E7490] transition-colors cursor-pointer"
                    >
                      {language === 'th' ? 'รีเซ็ตตัวกรอง' : 'Reset Filters'}
                    </button>
                  </td>
                </tr>
              ) : (
                filteredChannels.map((ch, idx) => {
                  const reading = computeLiveReading(ch, idx);
                  const isRowSelected = selectedChannel?.id === ch.id;
                  return (
                    <tr
                      key={ch.id}
                      onClick={() => setSelectedChannelId(ch.id)}
                      className={`transition-colors cursor-pointer ${
                        isRowSelected
                          ? 'bg-[#0891B2]/[0.05] dark:bg-[#0891B2]/15'
                          : 'hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/60'
                      }`}
                    >
                      <td className="py-3 px-4 font-mono tabular-nums text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap">
                        {ch.id}
                      </td>
                      <td className="py-3 px-4 text-[#0F172A] dark:text-[#F1F5F9] font-medium whitespace-nowrap">
                        {ch.machineName[language]}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                          {ch.sensorType[language]}
                        </div>
                        <div className="text-xs text-[#475569] dark:text-[#94A3B8]">{ch.interfaceBus}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#475569] dark:text-[#94A3B8] whitespace-nowrap">
                        {ch.sampleRate[language]}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0F172A] dark:text-[#F8FAFC] whitespace-nowrap">
                        {reading.value}{' '}
                        <span className="text-xs font-normal text-[#475569] dark:text-[#94A3B8]">{ch.unit}</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#475569] dark:text-[#94A3B8] whitespace-nowrap">
                        {ch.nominalRange} {ch.unit}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs font-semibold">
                        {reading.status === 'nominal' && (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            {language === 'th' ? '● ปกติ' : '● Nominal'}
                          </span>
                        )}
                        {reading.status === 'transient' && (
                          <span className="text-[#0891B2] dark:text-[#22D3EE]">
                            {language === 'th' ? '▲ ช่วงปรับเปลี่ยนรอบ' : '▲ Step Transient'}
                          </span>
                        )}
                        {reading.status === 'fault' && (
                          <span className="text-amber-700 dark:text-amber-400">
                            {language === 'th' ? '✖ แจ้งเตือน Spike' : '✖ Spike Alert'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Selected Channel Inspection Footer Bar */}
        {selectedChannel && (
          <div className="px-4 sm:px-5 py-3 bg-[#F1F5F9] dark:bg-[#1E293B] border-t border-[#CBD5E1] dark:border-[#334155] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[#475569] dark:text-[#94A3B8]">
              <Waves className="w-4 h-4 text-[#0891B2] dark:text-[#22D3EE]" aria-hidden="true" />
              <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                {language === 'th' ? 'ช่องสัญญาณที่เลือก:' : 'Selected Channel:'}
              </span>
              <span className="font-mono font-semibold text-[#0891B2] dark:text-[#22D3EE]">
                {selectedChannel.id}
              </span>
              <span aria-hidden="true">·</span>
              <span>{selectedChannel.sensorType[language]}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedChannel.interfaceBus}</span>
            </div>
            <div className="font-mono tabular-nums text-[#475569] dark:text-[#94A3B8]">
              {language === 'th' ? 'ค่าฐาน:' : 'Baseline:'}{' '}
              <strong className="text-[#0F172A] dark:text-[#F1F5F9]">
                {selectedChannel.baseValue} {selectedChannel.unit}
              </strong>
              {' / '}
              {language === 'th' ? 'เกณฑ์ Spike:' : 'Spike Threshold:'}{' '}
              <strong className="text-amber-700 dark:text-amber-400">
                {selectedChannel.anomalyValue} {selectedChannel.unit}
              </strong>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
