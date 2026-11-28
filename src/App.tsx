import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Cpu,
  Gauge,
  GitCompare,
  Languages,
  Layers,
  Map,
  Menu,
  Moon,
  SlidersHorizontal,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { ArchitectureSection } from './components/ArchitectureSection';
import { CapabilitiesSection } from './components/CapabilitiesSection';
import { ComparisonAndRoadmapSection } from './components/ComparisonAndRoadmapSection';
import { HeroTelemetryCanvas } from './components/HeroTelemetryCanvas';
import { LiveDashboardPage } from './components/LiveDashboardPage';
import { Language, LocalizedText, TELEMETRY_MODES, TelemetryMode } from './data/platformData';

interface NavItem {
  id: string;
  label: LocalizedText;
  icon: React.ReactNode;
}

const SIDEBAR_NAV_ITEMS: NavItem[] = [
  {
    id: 'hero-telemetry',
    label: { en: 'Live Telemetry', th: 'กราฟ Telemetry สด' },
    icon: <Activity className="w-4 h-4" aria-hidden="true" />,
  },
  {
    id: 'capabilities',
    label: { en: 'Machine Capabilities', th: 'ขีดความสามารถเครื่องจักร' },
    icon: <Layers className="w-4 h-4" aria-hidden="true" />,
  },
  {
    id: 'architecture',
    label: { en: 'System Architecture', th: 'สถาปัตยกรรมระบบ' },
    icon: <Cpu className="w-4 h-4" aria-hidden="true" />,
  },
  {
    id: 'comparison',
    label: { en: 'Maintenance Matrix', th: 'ตารางเปรียบเทียบ' },
    icon: <GitCompare className="w-4 h-4" aria-hidden="true" />,
  },
  {
    id: 'roadmap',
    label: { en: 'Future Roadmap', th: 'แผนพัฒนาในอนาคต' },
    icon: <Map className="w-4 h-4" aria-hidden="true" />,
  },
  {
    id: 'credits',
    label: { en: 'Project Credits', th: 'คณะผู้พัฒนา' },
    icon: <Users className="w-4 h-4" aria-hidden="true" />,
  },
];

const TOP_NAV_LINKS: { id: string; label: LocalizedText }[] = [
  { id: 'hero-telemetry', label: { en: 'Telemetry', th: 'กราฟสด' } },
  { id: 'capabilities', label: { en: 'Capabilities', th: 'เครื่องจักร' } },
  { id: 'architecture', label: { en: 'Architecture', th: 'สถาปัตยกรรม' } },
  { id: 'comparison', label: { en: 'Comparison', th: 'เปรียบเทียบ' } },
  { id: 'roadmap', label: { en: 'Roadmap', th: 'แผนอนาคต' } },
];

export default function App() {
  const [activeView, setActiveView] = useState<'overview' | 'dashboard'>('overview');
  const [telemetryMode, setTelemetryMode] = useState<TelemetryMode>('step-response');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [activeSection, setActiveSection] = useState<string>('hero-telemetry');

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('edge-ai-theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [language, setLanguage] = useState<Language>(() => {
    try {
      const saved = window.localStorage.getItem('edge-ai-lang');
      return saved === 'th' ? 'th' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('edge-ai-theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage failure
    }
  }, [isDark]);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem('edge-ai-lang', language);
    } catch {
      // ignore storage failure
    }
  }, [language]);

  useEffect(() => {
    if (activeView !== 'overview') return;
    const sectionIds = SIDEBAR_NAV_ITEMS.map((item) => item.id);
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: '-25% 0px -60% 0px', threshold: 0.05 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [activeView]);

  const scrollToSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    if (activeView !== 'overview') {
      setActiveView('overview');
      window.setTimeout(() => {
        const target = document.getElementById(sectionId);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
      return;
    }
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const openLiveDashboard = () => {
    setMobileMenuOpen(false);
    setActiveView('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleSidebar = () => {
    if (window.innerWidth < 1024) {
      setMobileMenuOpen((prev) => !prev);
    } else {
      setSidebarOpen((prev) => !prev);
    }
  };

  const toggleLanguage = () => {
    setLanguage((prev) => (prev === 'en' ? 'th' : 'en'));
  };

  const toggleTheme = () => {
    setIsDark((prev) => !prev);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#E2E8F0] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9] transition-colors duration-200">
      {/* PrimeVue Sakai Top Bar */}
      <header className="sticky top-0 z-40 h-16 bg-white dark:bg-[#111827] border-b border-[#CBD5E1] dark:border-[#1E293B] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 xl:gap-8 shadow-2xs transition-colors duration-200">
        {/* Zone 1: Sidebar Toggle + Left-Aligned Brand Wordmark */}
        <div className="flex items-center justify-start gap-2 sm:gap-3 min-w-0 flex-1 xl:flex-initial">
          {activeView === 'overview' && (
            <button
              type="button"
              onClick={handleToggleSidebar}
              aria-label={language === 'th' ? 'เปิดหรือปิดแถบเมนูด้านข้าง' : 'Toggle navigation sidebar'}
              aria-expanded={sidebarOpen}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0891B2] shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          )}

          <a
            href="#hero-telemetry"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('hero-telemetry');
            }}
            className="flex items-center justify-start gap-2 text-sm sm:text-base lg:text-lg font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] whitespace-nowrap min-w-0"
          >
            <svg
              viewBox="0 0 28 28"
              className="hidden xl:block w-7 h-7 shrink-0 text-[#0891B2] dark:text-[#22D3EE]"
              fill="none"
              aria-hidden="true"
            >
              <rect x="2" y="2" width="24" height="24" rx="6" stroke="currentColor" strokeWidth="2" />
              <path
                d="M6 16h3.5l2.2-6 3.1 10 2.4-6.5L19 16h3"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="truncate">Edge AI Factory Monitor</span>
          </a>
        </div>

        {/* Zone 2: Clean Single-Line Section Links */}
        <nav
          aria-label={language === 'th' ? 'เมนูนำทางหลัก' : 'Primary sections'}
          className="hidden xl:flex items-center gap-6 text-sm font-medium text-[#475569] dark:text-[#94A3B8]"
        >
          {TOP_NAV_LINKS.map((link) => {
            const isActive = activeSection === link.id;
            return (
              <a
                key={link.id}
                href={`#${link.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(link.id);
                }}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-[#0891B2] dark:border-[#22D3EE] text-[#0F172A] dark:text-[#F8FAFC]'
                    : 'border-transparent hover:text-[#0F172A] dark:hover:text-[#F1F5F9] hover:border-[#CBD5E1] dark:hover:border-[#334155]'
                }`}
              >
                {link.label[language]}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Language Toggle + Dark/Light Toggle + Primary CTA */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Thai / English Language Toggle */}
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={language === 'th' ? 'Switch language to English' : 'เปลี่ยนภาษาเป็นภาษาไทย'}
            title={language === 'th' ? 'Switch to English' : 'เปลี่ยนเป็นภาษาไทย'}
            className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#0891B2] dark:hover:border-[#22D3EE] hover:text-[#0891B2] dark:hover:text-[#22D3EE] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0891B2]"
          >
            <Languages className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#22D3EE]" aria-hidden="true" />
            <span className="font-mono">{language === 'th' ? 'TH' : 'EN'}</span>
          </button>

          {/* Dark / Light Mode Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-pressed={isDark}
            title={isDark ? 'Light Mode' : 'Dark Mode'}
            className="w-9 h-9 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] flex items-center justify-center text-[#475569] dark:text-[#CBD5E1] hover:border-[#0891B2] dark:hover:border-[#22D3EE] hover:text-[#0891B2] dark:hover:text-[#22D3EE] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#0891B2]"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          {/* Primary Action */}
          {activeView === 'overview' ? (
            <button
              type="button"
              onClick={openLiveDashboard}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#0891B2] text-white text-xs sm:text-sm font-semibold hover:bg-[#0E7490] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0891B2]"
            >
              <span>{language === 'th' ? 'แดชบอร์ดสด' : 'Live Dashboard'}</span>
              <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => scrollToSection('hero-telemetry')}
              className="inline-flex items-center gap-1.5 h-9 px-3 sm:px-4 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] text-[#0F172A] dark:text-[#F1F5F9] text-xs sm:text-sm font-semibold hover:border-[#0891B2] dark:hover:border-[#22D3EE] hover:text-[#0891B2] dark:hover:text-[#22D3EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0891B2]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{language === 'th' ? 'ภาพรวมระบบ' : 'Overview'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Sakai Layout Body */}
      {activeView === 'dashboard' ? (
        <main className="flex-1 min-w-0 flex flex-col">
          <LiveDashboardPage
            onBackToOverview={() => scrollToSection('hero-telemetry')}
            isDark={isDark}
            language={language}
          />
        </main>
      ) : (
      <div className="flex-1 flex relative">
        {/* Desktop Collapsible Sakai Sidebar */}
        <aside
          aria-label={language === 'th' ? 'แถบนำทางพื้นที่ทำงาน' : 'Workspace navigation'}
          className={`hidden lg:block shrink-0 bg-white dark:bg-[#111827] border-r border-[#CBD5E1] dark:border-[#1E293B] transition-all duration-200 overflow-hidden ${
            sidebarOpen ? 'w-64' : 'w-0 border-r-0'
          }`}
        >
          <div className="w-64 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto p-4 flex flex-col justify-between gap-6">
            <div className="space-y-6">
              {/* Menu Group 1: Sections */}
              <div>
                <div className="px-3 mb-2 text-[11px] font-bold tracking-wider uppercase text-[#475569] dark:text-[#94A3B8]">
                  {language === 'th' ? 'ส่วนประกอบแพลตฟอร์ม' : 'Platform Sections'}
                </div>
                <ul className="space-y-1">
                  {SIDEBAR_NAV_ITEMS.map((item) => {
                    const isActive = activeSection === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => scrollToSection(item.id)}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer text-left ${
                            isActive
                              ? 'bg-[#0891B2]/10 dark:bg-[#22D3EE]/15 text-[#0891B2] dark:text-[#22D3EE] font-semibold'
                              : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                          }`}
                        >
                          <span
                            className={
                              isActive
                                ? 'text-[#0891B2] dark:text-[#22D3EE]'
                                : 'text-[#475569] dark:text-[#94A3B8]'
                            }
                          >
                            {item.icon}
                          </span>
                          <span className="truncate">{item.label[language]}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Menu Group 2: Telemetry Signal Mode */}
              <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#1E293B]">
                <div className="px-3 mb-2 flex items-center gap-2 text-[11px] font-bold tracking-wider uppercase text-[#475569] dark:text-[#94A3B8]">
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{language === 'th' ? 'โหมดกราฟสัญญาณ' : 'Canvas Signal Mode'}</span>
                </div>
                <ul className="space-y-1">
                  {TELEMETRY_MODES.map((m) => {
                    const isActive = telemetryMode === m.id;
                    return (
                      <li key={m.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setTelemetryMode(m.id);
                            scrollToSection('hero-telemetry');
                          }}
                          aria-pressed={isActive}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer text-left ${
                            isActive
                              ? 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#0F172A] dark:text-[#F8FAFC] border border-[#CBD5E1] dark:border-[#334155]'
                              : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/60 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                          }`}
                        >
                          <span className="truncate">{m.label[language]}</span>
                          {isActive && (
                            <span className="font-mono text-[10px] font-semibold text-[#0891B2] dark:text-[#22D3EE]">
                              {language === 'th' ? 'ใช้งาน' : 'Active'}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>

            {/* Sidebar Dashboard Action */}
            <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#1E293B]">
              <button
                type="button"
                onClick={openLiveDashboard}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] border border-[#CBD5E1] dark:border-[#334155] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#0891B2] dark:hover:border-[#22D3EE] hover:text-[#0891B2] dark:hover:text-[#22D3EE] transition-colors cursor-pointer"
              >
                <span>{language === 'th' ? 'เปิดคอนโซลจริง' : 'Open Live Console'}</span>
                <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile Slide-Over Sakai Sidebar Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-[#0F172A]/40 dark:bg-black/60 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <aside
              aria-label={language === 'th' ? 'เมนูนำทางมือถือ' : 'Mobile navigation'}
              className="relative w-72 max-w-[85vw] bg-white dark:bg-[#111827] h-full border-r border-[#CBD5E1] dark:border-[#1E293B] p-4 flex flex-col justify-between z-10 overflow-y-auto"
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0] dark:border-[#1E293B]">
                  <span className="font-bold text-sm text-[#0F172A] dark:text-[#F8FAFC]">
                    Edge AI Factory Monitor
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label={language === 'th' ? 'ปิดเมนูนำทาง' : 'Close navigation menu'}
                    className="p-1.5 rounded-lg text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="mt-4 space-y-1">
                  {SIDEBAR_NAV_ITEMS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => scrollToSection(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-left ${
                        activeSection === item.id
                          ? 'bg-[#0891B2]/10 dark:bg-[#22D3EE]/15 text-[#0891B2] dark:text-[#22D3EE] font-semibold'
                          : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label[language]}</span>
                    </button>
                  ))}
                </div>

                <div className="mt-6 pt-4 border-t border-[#E2E8F0] dark:border-[#1E293B]">
                  <div className="px-3 mb-2 text-[11px] font-bold tracking-wider uppercase text-[#475569] dark:text-[#94A3B8]">
                    {language === 'th' ? 'โหมดกราฟสัญญาณ' : 'Canvas Signal Mode'}
                  </div>
                  <div className="space-y-1">
                    {TELEMETRY_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setTelemetryMode(m.id);
                          scrollToSection('hero-telemetry');
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-left ${
                          telemetryMode === m.id
                            ? 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#0891B2] dark:text-[#22D3EE] font-semibold border border-[#CBD5E1] dark:border-[#334155]'
                            : 'text-[#475569] dark:text-[#94A3B8]'
                        }`}
                      >
                        <span>{m.label[language]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={openLiveDashboard}
                className="mt-6 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0891B2] text-white text-sm font-semibold cursor-pointer hover:bg-[#0E7490] transition-colors"
              >
                <span>{language === 'th' ? 'เปิดแดชบอร์ดแสดงผลสด' : 'Launch Live Dashboard'}</span>
                <Gauge className="w-4 h-4" />
              </button>
            </aside>
          </div>
        )}

        {/* Main Workspace Content */}
        <main className="flex-1 min-w-0 flex flex-col">
          {/* Hero Section with 60 FPS Continuous Step-Response Canvas */}
          <HeroTelemetryCanvas
            mode={telemetryMode}
            onModeChange={setTelemetryMode}
            onExploreArchitecture={() => scrollToSection('architecture')}
            onLaunchDashboard={openLiveDashboard}
            isDark={isDark}
            language={language}
          />

          {/* PrimeVue Sakai-Styled Workspace Content */}
          <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-12">
            <CapabilitiesSection telemetryMode={telemetryMode} language={language} />
            <ArchitectureSection language={language} />
            <ComparisonAndRoadmapSection
              language={language}
              onLaunchDashboard={openLiveDashboard}
            />
          </div>
        </main>
      </div>
      )}
    </div>
  );
}
