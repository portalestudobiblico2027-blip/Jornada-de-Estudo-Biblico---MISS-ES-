import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';

export type ActiveView = 'public' | 'student' | 'admin' | 'instructor' | 'guide';

interface HeaderProps {
  activeView: ActiveView;
  isSignedIn: boolean;
  isStaff: boolean;
  onNavigateView: (view: ActiveView) => void;
  onJumpSection: (sectionId: string) => void;
}

const NAV_ITEMS = [
  { id: 'projeto', label: 'Projeto' },
  { id: 'cursos', label: 'Cursos' },
  { id: 'calendario', label: 'Calendário' },
  { id: 'mural', label: 'Mural' },
  { id: 'inscricao', label: 'Inscrição' },
];

export function Header({
  activeView,
  isSignedIn,
  isStaff,
  onNavigateView,
  onJumpSection,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState('projeto');

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
      if (activeView !== 'public') return;
      const offsets = NAV_ITEMS.map((item) => {
        const el = document.getElementById(item.id);
        if (!el) return { id: item.id, top: Infinity };
        return { id: item.id, top: Math.abs(el.getBoundingClientRect().top - 120) };
      });
      const current = offsets.reduce((best, curr) =>
        curr.top < best.top ? curr : best
      );
      if (current.top !== Infinity) {
        setActiveSection(current.id);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [activeView]);

  const primaryActionLabel =
    activeView === 'public'
      ? isSignedIn
        ? isStaff
          ? 'Meu Painel'
          : 'Área do Aluno'
        : 'Área do Aluno'
      : 'Portal Público';

  const handlePrimaryAction = () => {
    setMobileOpen(false);
    if (activeView === 'public') {
      onNavigateView('student');
    } else {
      onNavigateView('public');
    }
  };

  const handleSectionClick = (id: string) => {
    setMobileOpen(false);
    onJumpSection(id);
  };

  const isDarkHeroTop = activeView === 'public' && !scrolled && !mobileOpen;

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-200 border-b ${
        isDarkHeroTop
          ? 'bg-[#0E281C] border-white/10'
          : 'bg-[#FAF9F6]/95 backdrop-blur-md border-[#E3E0D8]'
      }`}
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleSectionClick('topo')}
          className={`font-editorial text-lg sm:text-xl font-semibold tracking-tight transition-colors whitespace-nowrap shrink-0 cursor-pointer text-left ${
            isDarkHeroTop
              ? 'text-[#FAF9F6] hover:text-[#E5C170]'
              : 'text-[#17201B] hover:text-[#1B5E3C]'
          }`}
        >
          Jornada Bíblica 2027
        </button>

        {/* Zone 2: 5 concise single-line text links */}
        <nav
          aria-label="Navegação principal"
          className={`hidden md:flex items-center gap-7 text-sm font-medium ${
            isDarkHeroTop ? 'text-[#DCE5DF]' : 'text-[#46534C]'
          }`}
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === 'public' && activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSectionClick(item.id)}
                className={`py-1 border-b transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isDarkHeroTop
                    ? isActive
                      ? 'text-white border-[#D4A94E]'
                      : 'border-transparent hover:text-white hover:border-[#D4A94E]/60'
                    : isActive
                    ? 'text-[#1B5E3C] border-[#1B5E3C]'
                    : 'border-transparent hover:text-[#1B5E3C] hover:border-[#1B5E3C]/60'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handlePrimaryAction}
            className={`hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isDarkHeroTop
                ? 'bg-[#D4A94E] hover:bg-[#E0B962] text-[#0E281C]'
                : 'bg-[#1B5E3C] hover:bg-[#14492E] text-white'
            }`}
          >
            {primaryActionLabel}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileOpen}
            className={`md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border transition-colors shrink-0 cursor-pointer ${
              isDarkHeroTop
                ? 'border-white/20 text-[#FAF9F6] hover:bg-white/10'
                : 'border-[#E3E0D8] text-[#17201B] hover:bg-[#F2F0EA]'
            }`}
          >
            {mobileOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#FFFFFF] border-t border-[#E3E0D8] px-5 py-4 space-y-1 shadow-lg">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSectionClick(item.id)}
              className="block w-full text-left px-3 py-3 text-base font-medium text-[#17201B] hover:bg-[#F2F0EA] rounded-lg transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
          <div className="pt-3 border-t border-[#E3E0D8]">
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg transition-colors cursor-pointer"
            >
              {primaryActionLabel}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
