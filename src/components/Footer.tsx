import { Lock } from 'lucide-react';
import { getTextStyleClass, resolveAssetUrl } from '../lib/siteConfig';
import type { FooterLinkItem, SiteConfig } from '../types';
import type { ActiveView } from './Header';

interface FooterProps {
  siteConfig: SiteConfig;
  onNavigateView: (view: ActiveView) => void;
  onJumpSection: (sectionId: string) => void;
  onOpenLgpd: () => void;
  onOpenAdminGate: () => void;
}

function isSafeExternalUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:')
  ) {
    return trimmed;
  }
  return null;
}

export function Footer({
  siteConfig,
  onNavigateView,
  onJumpSection,
  onOpenLgpd,
  onOpenAdminGate,
}: FooterProps) {
  const f = siteConfig.footer;
  const tx = (key: string) => getTextStyleClass(siteConfig.textStyles, key);

  const renderFooterLink = (item: FooterLinkItem) => {
    if (item.action === 'url') {
      const safeHref = isSafeExternalUrl(item.url);
      if (!safeHref) return null;
      const isWeb = safeHref.startsWith('http');
      return (
        <li key={item.id}>
          <a
            href={safeHref}
            target={isWeb ? '_blank' : undefined}
            rel={isWeb ? 'noopener noreferrer' : undefined}
            className={`inline-block w-full hover:text-white transition-colors cursor-pointer ${tx('footerLinks')}`}
          >
            {item.label}
          </a>
        </li>
      );
    }

    const handleClick = () => {
      if (item.action === 'view:student') {
        onNavigateView('student');
      } else if (item.action === 'view:guide') {
        onNavigateView('guide');
      } else if (item.action === 'modal:lgpd') {
        onOpenLgpd();
      } else if (item.action.startsWith('section:')) {
        onJumpSection(item.action.replace('section:', ''));
      }
    };

    return (
      <li key={item.id}>
        <button
          type="button"
          onClick={handleClick}
          className={`w-full text-left hover:text-white transition-colors cursor-pointer ${tx('footerLinks')}`}
        >
          {item.label}
        </button>
      </li>
    );
  };

  return (
    <footer className="bg-[#0E281C] text-[#DCE5DF] border-t border-[#1D4432]">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10">
          <div className="md:col-span-5 flex items-start gap-5">
            {f.showLogo && (
              <img
                src={resolveAssetUrl(f.logoUrl)}
                alt={f.logoAlt || 'Logotipo oficial'}
                referrerPolicy="no-referrer"
                className="w-24 h-24 object-contain shrink-0 drop-shadow-[0_8px_18px_rgba(0,0,0,0.3)]"
              />
            )}
            <div className="flex-1 min-w-0">
              <h2
                className={`font-editorial text-xl font-semibold text-[#FAF9F6] ${tx('footerTitle')}`}
              >
                {f.title}
              </h2>
              <p
                className={`text-sm text-[#C7D4CC] mt-1.5 leading-relaxed whitespace-pre-line ${tx('footerDescription')}`}
              >
                {f.description}
              </p>
              {f.quote && (
                <p
                  className={`text-xs italic text-[#E5C170] mt-3 font-editorial whitespace-pre-line ${tx('footerQuote')}`}
                >
                  {f.quote}
                </p>
              )}
              {f.contactInfo && f.contactInfo.trim() && (
                <p
                  className={`text-xs text-[#A5B8AC] mt-3 whitespace-pre-line ${tx('footerContact')}`}
                >
                  {f.contactInfo}
                </p>
              )}
            </div>
          </div>

          <div className="md:col-span-3 md:col-start-7">
            <h3
              className={`text-xs font-semibold tracking-widest uppercase text-[#E5C170] mb-4 ${tx('footerNavTitle')}`}
            >
              {f.navTitle}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#DCE5DF]">
              {f.navLinks.map(renderFooterLink)}
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3
              className={`text-xs font-semibold tracking-widest uppercase text-[#E5C170] mb-4 ${tx('footerAccessTitle')}`}
            >
              {f.accessTitle}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#DCE5DF]">
              {f.accessLinks.map(renderFooterLink)}
              {!f.accessLinks.some((item) => item.action === 'view:guide') &&
                !f.navLinks.some((item) => item.action === 'view:guide') && (
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigateView('guide')}
                      className={`w-full text-left hover:text-white transition-colors cursor-pointer ${tx('footerLinks')}`}
                    >
                      Manual de Uso (Guia)
                    </button>
                  </li>
                )}
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#A5B8AC]">
          <span className={tx('footerCopyright')}>{f.copyright}</span>
          <div className="flex items-center gap-3">
            <span className={tx('footerBottomInfo')}>{f.bottomInfo}</span>
            <button
              type="button"
              onClick={onOpenAdminGate}
              aria-label="Acesso restrito"
              className="inline-flex items-center justify-center p-1 text-[#A5B8AC] opacity-20 hover:opacity-65 focus:opacity-75 transition-opacity cursor-pointer shrink-0"
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
