import React from 'react';
import { Check, Minus } from 'lucide-react';
import { COMPARISON_ROWS, Language, ROADMAP_STEPS } from '../data/platformData';

interface ComparisonAndRoadmapSectionProps {
  language: Language;
  onLaunchDashboard: () => void;
}

export const ComparisonAndRoadmapSection: React.FC<ComparisonAndRoadmapSectionProps> = ({
  language,
  onLaunchDashboard,
}) => {
  return (
    <>
      {/* Section 3: Traditional Maintenance vs. Edge AI Factory Monitor */}
      <section id="comparison" aria-labelledby="comparison-heading" className="scroll-mt-20 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold tracking-wider uppercase text-[#0891B2] dark:text-[#22D3EE]">
              {language === 'th' ? '03 · ตารางเปรียบเทียบประสิทธิภาพ' : '03 · Operational Comparison'}
            </p>
            <h2
              id="comparison-heading"
              className="mt-1 text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight"
            >
              {language === 'th'
                ? 'การซ่อมบำรุงแบบดั้งเดิม เทียบกับ Edge AI Factory Monitor'
                : 'Traditional Maintenance vs. Edge AI Factory Monitor'}
            </h2>
          </div>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] max-w-md">
            {language === 'th'
              ? 'ยกระดับจากการเดินตรวจตามรอบเวลา สู่การตรวจวัดต่อเนื่องระดับมิลลิวินาทีและการวิเคราะห์เชิงพยากรณ์'
              : 'Replacing reactive manual inspections with continuous deterministic sensing and predictive state estimation.'}
          </p>
        </div>

        <div className="sakai-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F1F5F9] dark:bg-[#1E293B] border-b border-[#CBD5E1] dark:border-[#334155] text-xs font-semibold text-[#475569] dark:text-[#CBD5E1]">
                  <th scope="col" className="py-3.5 px-5 whitespace-nowrap">
                    {language === 'th' ? 'หัวข้อเปรียบเทียบ' : 'Evaluation Criteria'}
                  </th>
                  <th scope="col" className="py-3.5 px-5 whitespace-nowrap">
                    {language === 'th' ? 'การตรวจเช็กตามรอบแบบเดิม' : 'Manual Scheduled Checks'}
                  </th>
                  <th scope="col" className="py-3.5 px-5 whitespace-nowrap text-[#0891B2] dark:text-[#22D3EE]">
                    Edge AI Factory Monitor
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] text-sm">
                {COMPARISON_ROWS.map((row) => (
                  <tr
                    key={row.capability.en}
                    className="hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/60 transition-colors"
                  >
                    <td className="py-4 px-5 font-semibold text-[#0F172A] dark:text-[#F8FAFC] whitespace-nowrap">
                      {row.capability[language]}
                    </td>

                    <td className="py-4 px-5 text-[#475569] dark:text-[#94A3B8]">
                      <div className="flex items-start gap-2.5">
                        <span
                          className="mt-0.5 w-5 h-5 rounded-full bg-[#F1F5F9] dark:bg-[#1E293B] border border-[#CBD5E1] dark:border-[#334155] flex items-center justify-center shrink-0 text-[#94A3B8] dark:text-[#64748B]"
                          aria-hidden="true"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </span>
                        <span>{row.traditionalText[language]}</span>
                      </div>
                    </td>

                    <td className="py-4 px-5 text-[#0F172A] dark:text-[#F1F5F9] font-medium bg-[#0891B2]/[0.025] dark:bg-[#0891B2]/10">
                      <div className="flex items-start gap-2.5">
                        <span
                          className="mt-0.5 w-5 h-5 rounded-full bg-[#0891B2]/12 dark:bg-[#22D3EE]/15 border border-[#0891B2]/30 dark:border-[#22D3EE]/35 flex items-center justify-center shrink-0 text-[#0891B2] dark:text-[#22D3EE]"
                          aria-hidden="true"
                        >
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        </span>
                        <span>{row.edgeAiText[language]}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 4: Future Roadmap (4-Step Horizontal Cards) */}
      <section id="roadmap" aria-labelledby="roadmap-heading" className="scroll-mt-20 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold tracking-wider uppercase text-[#0891B2] dark:text-[#22D3EE]">
              {language === 'th' ? '04 · แผนพัฒนาในอนาคต' : '04 · Future Development Roadmap'}
            </p>
            <h2
              id="roadmap-heading"
              className="mt-1 text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight"
            >
              {language === 'th'
                ? 'ต่อยอดจากโหนด Edge สู่ระบบ AI ทั้งโรงงาน'
                : 'Scaling from Single Edge Node to Plant-Wide Fleet AI'}
            </h2>
          </div>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] max-w-md">
            {language === 'th'
              ? 'แผนการพัฒนา 4 ระยะ ตั้งแต่การเพิ่มเซนเซอร์หลากหลายชนิดจนถึงระบบแจ้งเตือนอัตโนมัติ'
              : 'Four-phase engineering expansion from multi-sensor arrays to automated shift escalation.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {ROADMAP_STEPS.map((item) => (
            <article key={item.step} className="sakai-card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0] dark:border-[#1E293B]">
                  <span className="font-mono tabular-nums text-sm font-bold text-[#0891B2] dark:text-[#22D3EE]">
                    {language === 'th' ? `ระยะที่ ${item.step}` : `Phase ${item.step}`}
                  </span>
                  <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8] truncate">
                    {item.subtitle[language]}
                  </span>
                </div>

                <h3 className="mt-4 text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  {item.title[language]}
                </h3>
                <p className="mt-2 text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                  {item.description[language]}
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] text-xs text-[#475569] dark:text-[#94A3B8]">
                {item.deliverables.map((d) => d[language]).join(' · ')}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Credits Footer */}
      <footer
        id="credits"
        className="sakai-card px-6 py-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-sm"
      >
        <div className="space-y-1">
          <div className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
            {language === 'th'
              ? 'Edge AI Factory Monitor — แพลตฟอร์ม IoT อุตสาหกรรมและการซ่อมบำรุงเชิงพยากรณ์'
              : 'Edge AI Factory Monitor — Industrial IoT & Predictive Maintenance Platform'}
          </div>
          {language === 'th' ? (
            <p className="text-[#475569] dark:text-[#94A3B8] leading-relaxed">
              พัฒนาโดย <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">นายชัยภัทร เขียวชัย</span>,{' '}
              <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">นายชนาธิป จินประชา</span> และ{' '}
              <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">นายชัชวิน นารีเลิศ</span>{' '}
              (อาจารย์ที่ปรึกษา: <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">ดร.เศรษฐพันธ์ สุขใส</span>) —{' '}
              วิทยาลัยอาชีวศึกษาภูเก็ต &amp; depa (Coding Thailand)
            </p>
          ) : (
            <p className="text-[#475569] dark:text-[#94A3B8] leading-relaxed">
              Developed by <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">Chaiyaphat Khiaochai</span>,{' '}
              <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">Chanathip Jinpracha</span>, and{' '}
              <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">Chatchawin Nareelert</span>{' '}
              (Advisor: <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">Dr. Setthaphan Suksai</span>) —{' '}
              Phuket Vocational College &amp; depa (Coding Thailand).
            </p>
          )}
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
            {language === 'th' ? 'ตัวเครื่อง เฟิร์มแวร์ และไลบรารีควบคุม สร้างโดย ' : 'Machine, firmware and control library by '}
            <a
              href="https://github.com/fxprime/mocking_machine"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#0891B2] dark:text-[#22D3EE] hover:underline"
            >
              fxprime/mocking_machine
            </a>
            .
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-medium text-[#475569] dark:text-[#94A3B8] shrink-0">
          <a
            href="#hero-telemetry"
            className="hover:text-[#0891B2] dark:hover:text-[#22D3EE] transition-colors whitespace-nowrap"
          >
            {language === 'th' ? 'กลับขึ้นด้านบน' : 'Back to Top'}
          </a>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={onLaunchDashboard}
            className="text-[#0891B2] dark:text-[#22D3EE] hover:underline whitespace-nowrap cursor-pointer"
          >
            {language === 'th' ? 'แดชบอร์ดสด' : 'Live Dashboard'}
          </button>
        </div>
      </footer>
    </>
  );
};
