import {
  ArrowDown,
  ArrowUp,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_SITE_CONFIG,
  getTextStyleClass,
  resolveAssetUrl,
} from '../lib/siteConfig';
import type {
  FooterConfig,
  FooterLinkAction,
  FooterLinkItem,
  SiteConfig,
  TextStyleSetting,
} from '../types';
import { FormatToolbar } from './FormatToolbar';
import { LogoUploaderField, OFFICIAL_HD_LOGO_PATH } from './LogoUploaderField';

interface AdminFooterEditorProps {
  siteConfig: SiteConfig;
  onChange: (next: SiteConfig) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const ACTION_OPTIONS: { value: FooterLinkAction; label: string }[] = [
  { value: 'section:projeto', label: 'Seção: Projeto / Apresentação' },
  { value: 'section:cursos', label: 'Seção: Catálogo de Cursos' },
  { value: 'section:calendario', label: 'Seção: Calendário Semestral' },
  { value: 'section:mural', label: 'Seção: Mural Virtual' },
  { value: 'section:biblioteca-preview', label: 'Seção: Biblioteca PDF e Avaliações' },
  { value: 'section:inscricao', label: 'Seção: Formulário de Inscrição' },
  { value: 'section:canal-duvidas', label: 'Seção: Canal de Dúvidas' },
  { value: 'section:duvidas-frequentes', label: 'Seção: Perguntas Frequentes' },
  { value: 'view:student', label: 'Abrir: Área do Aluno' },
  { value: 'view:guide', label: 'Abrir: Manual de Uso (Guia)' },
  { value: 'modal:lgpd', label: 'Abrir: Privacidade e LGPD' },
  { value: 'url', label: 'Link externo (https:// / mailto: / tel:)' },
];

export function AdminFooterEditor({
  siteConfig,
  onChange,
  onNotify,
}: AdminFooterEditorProps) {
  const f = siteConfig.footer;
  const tx = (key: string) => getTextStyleClass(siteConfig.textStyles, key);

  const updateFooter = (patch: Partial<FooterConfig>) => {
    onChange({
      ...siteConfig,
      footer: {
        ...f,
        ...patch,
      },
    });
  };

  const updateStyle = (key: string, nextStyle: TextStyleSetting) => {
    onChange({
      ...siteConfig,
      textStyles: {
        ...siteConfig.textStyles,
        [key]: nextStyle,
      },
    });
  };

  const updateLinks = (
    listKey: 'navLinks' | 'accessLinks',
    next: FooterLinkItem[]
  ) => {
    updateFooter({ [listKey]: next });
  };

  const moveLink = (
    listKey: 'navLinks' | 'accessLinks',
    index: number,
    direction: -1 | 1
  ) => {
    const current = [...f[listKey]];
    const target = index + direction;
    if (target < 0 || target >= current.length) return;
    const [item] = current.splice(index, 1);
    current.splice(target, 0, item);
    updateLinks(listKey, current);
  };

  const resetFooter = () => {
    updateFooter({ ...DEFAULT_SITE_CONFIG.footer });
    onNotify('Rodapé restaurado ao modelo padrão.', 'success');
  };

  const fieldLabel = (label: string, styleKey?: string) => (
    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
      <label className="text-xs font-semibold text-[#17201B]">{label}</label>
      {styleKey && (
        <FormatToolbar
          label={label}
          value={siteConfig.textStyles?.[styleKey]}
          onChange={(next) => updateStyle(styleKey, next)}
        />
      )}
    </div>
  );

  const inputClass =
    'w-full px-3.5 py-2 text-sm bg-white border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none text-[#17201B]';

  const renderLinkEditor = (
    listKey: 'navLinks' | 'accessLinks',
    columnTitle: string,
    titleKey: 'navTitle' | 'accessTitle',
    titleStyleKey: string
  ) => {
    const items = f[listKey];
    return (
      <div className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-editorial text-xl font-semibold text-[#17201B]">
            {columnTitle}
          </h3>
          <button
            type="button"
            onClick={() =>
              updateLinks(listKey, [
                ...items,
                {
                  id: `${listKey}-${Date.now()}`,
                  label: 'Novo link',
                  action: 'section:projeto',
                },
              ])
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Adicionar link</span>
          </button>
        </div>

        <div>
          {fieldLabel('Título da coluna', titleStyleKey)}
          <input
            type="text"
            value={f[titleKey]}
            onChange={(e) => updateFooter({ [titleKey]: e.target.value })}
            className={inputClass}
          />
        </div>

        <div className="space-y-3 pt-2 border-t border-[#E3E0D8]">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="p-3.5 bg-[#FAF9F6] border border-[#E3E0D8] rounded-lg space-y-2.5"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={item.label}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, label: e.target.value };
                    updateLinks(listKey, next);
                  }}
                  placeholder="Texto do link"
                  className={inputClass}
                />
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveLink(listKey, idx, -1)}
                  aria-label="Mover link para cima"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-[#E3E0D8] bg-white text-[#46534C] hover:border-[#1B5E3C] disabled:opacity-35 cursor-pointer shrink-0"
                >
                  <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={idx === items.length - 1}
                  onClick={() => moveLink(listKey, idx, 1)}
                  aria-label="Mover link para baixo"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-[#E3E0D8] bg-white text-[#46534C] hover:border-[#1B5E3C] disabled:opacity-35 cursor-pointer shrink-0"
                >
                  <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={items.length <= 1}
                  onClick={() =>
                    updateLinks(
                      listKey,
                      items.filter((_, i) => i !== idx)
                    )
                  }
                  aria-label="Remover link"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-35 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <select
                value={item.action}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = {
                    ...item,
                    action: e.target.value as FooterLinkAction,
                  };
                  updateLinks(listKey, next);
                }}
                className={inputClass}
              >
                {ACTION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {item.action === 'url' && (
                <input
                  type="text"
                  value={item.url || ''}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, url: e.target.value };
                    updateLinks(listKey, next);
                  }}
                  placeholder="Ex.: https://instagram.com/suapagina ou mailto:contato@igreja.org.br"
                  className={inputClass}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-2xl font-semibold text-[#17201B]">
            Edição Completa do Rodapé
          </h2>
          <p className="text-xs text-[#66736C] mt-1">
            Personalize 100% do rodapé: logotipo, textos, versículo, informações de contato, colunas de links, direitos autorais, alinhamento e negrito.
          </p>
        </div>
        <button
          type="button"
          onClick={resetFooter}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#46534C] bg-white border border-[#CDC8BC] hover:border-[#1B5E3C] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Restaurar rodapé padrão</span>
        </button>
      </div>

      {/* Live Preview */}
      <div className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9A6F1C]">
          Pré-visualização em tempo real
        </p>
        <div className="bg-[#0E281C] text-[#DCE5DF] border border-[#1D4432] rounded-xl overflow-hidden shadow-sm">
          <div className="px-6 py-8">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-6 border-b border-white/10">
              <div className="md:col-span-5 flex items-start gap-4">
                {f.showLogo && (
                  <img
                    src={resolveAssetUrl(f.logoUrl)}
                    alt={f.logoAlt || 'Logotipo oficial'}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 object-contain shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <p className={`font-editorial text-lg font-semibold text-[#FAF9F6] ${tx('footerTitle')}`}>
                    {f.title || 'Título do rodapé'}
                  </p>
                  <p className={`text-xs text-[#C7D4CC] mt-1 leading-relaxed whitespace-pre-line ${tx('footerDescription')}`}>
                    {f.description}
                  </p>
                  {f.quote && (
                    <p className={`text-[11px] italic text-[#E5C170] mt-2 font-editorial whitespace-pre-line ${tx('footerQuote')}`}>
                      {f.quote}
                    </p>
                  )}
                  {f.contactInfo && f.contactInfo.trim() && (
                    <p className={`text-[11px] text-[#A5B8AC] mt-2 whitespace-pre-line ${tx('footerContact')}`}>
                      {f.contactInfo}
                    </p>
                  )}
                </div>
              </div>
              <div className="md:col-span-3 md:col-start-7">
                <p className={`text-[10px] font-semibold tracking-widest uppercase text-[#E5C170] mb-2.5 ${tx('footerNavTitle')}`}>
                  {f.navTitle}
                </p>
                <ul className="space-y-1.5 text-xs text-[#DCE5DF]">
                  {f.navLinks.map((l) => (
                    <li key={l.id} className={tx('footerLinks')}>
                      {l.label}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="md:col-span-3">
                <p className={`text-[10px] font-semibold tracking-widest uppercase text-[#E5C170] mb-2.5 ${tx('footerAccessTitle')}`}>
                  {f.accessTitle}
                </p>
                <ul className="space-y-1.5 text-xs text-[#DCE5DF]">
                  {f.accessLinks.map((l) => (
                    <li key={l.id} className={tx('footerLinks')}>
                      {l.label}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="pt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-[#A5B8AC]">
              <span className={tx('footerCopyright')}>{f.copyright}</span>
              <div className="flex items-center gap-2">
                <span className={tx('footerBottomInfo')}>{f.bottomInfo}</span>
                <Lock className="w-3 h-3 opacity-35 shrink-0" aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Identity & Logo */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4">
          <h3 className="font-editorial text-xl font-semibold text-[#17201B]">
            Identidade, Descrição e Versículo
          </h3>

          <div>
            {fieldLabel('Título institucional', 'footerTitle')}
            <input
              type="text"
              value={f.title}
              onChange={(e) => updateFooter({ title: e.target.value })}
              className={inputClass}
            />
          </div>

          <div>
            {fieldLabel('Descrição do projeto no rodapé', 'footerDescription')}
            <textarea
              rows={3}
              value={f.description}
              onChange={(e) => updateFooter({ description: e.target.value })}
              className={`${inputClass} resize-y`}
            />
          </div>

          <div>
            {fieldLabel('Versículo / Citação bíblica (opcional)', 'footerQuote')}
            <textarea
              rows={2}
              value={f.quote}
              onChange={(e) => updateFooter({ quote: e.target.value })}
              placeholder="Deixe em branco para ocultar"
              className={`${inputClass} resize-y`}
            />
          </div>

          <div>
            {fieldLabel(
              'Contato, endereço ou horário (opcional)',
              'footerContact'
            )}
            <textarea
              rows={2}
              value={f.contactInfo}
              onChange={(e) => updateFooter({ contactInfo: e.target.value })}
              placeholder="Ex.: Secretaria de Missões · contato@igreja.org.br · (00) 90000-0000"
              className={`${inputClass} resize-y`}
            />
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4 self-start">
          <h3 className="font-editorial text-xl font-semibold text-[#17201B]">
            Logotipo e Faixa Inferior
          </h3>

          <label className="flex items-center gap-2.5 text-sm text-[#17201B] cursor-pointer">
            <input
              type="checkbox"
              checked={f.showLogo}
              onChange={(e) => updateFooter({ showLogo: e.target.checked })}
              className="w-4 h-4 accent-[#1B5E3C] rounded cursor-pointer"
            />
            <span>Exibir logotipo no rodapé</span>
          </label>

          {f.showLogo && (
            <LogoUploaderField
              title="Logo Oficial (MISSÕES) — Rodapé"
              logoUrl={f.logoUrl || OFFICIAL_HD_LOGO_PATH}
              logoAlt={f.logoAlt || 'Logotipo oficial da Secretaria de Missões'}
              onChangeUrl={(nextUrl) => updateFooter({ logoUrl: nextUrl })}
              onChangeAlt={(nextAlt) => updateFooter({ logoAlt: nextAlt })}
              syncOtherLabel="Copiar da página principal"
              onSyncOther={() => {
                updateFooter({
                  logoUrl: siteConfig.hero.logoUrl || OFFICIAL_HD_LOGO_PATH,
                  logoAlt: siteConfig.hero.logoAlt || f.logoAlt,
                });
                onNotify('Logotipo da página principal aplicado ao rodapé!', 'success');
              }}
              onNotify={onNotify}
            />
          )}

          <div className="pt-3 border-t border-[#E3E0D8] space-y-4">
            <div>
              {fieldLabel(
                'Direitos autorais (lado esquerdo)',
                'footerCopyright'
              )}
              <input
                type="text"
                value={f.copyright}
                onChange={(e) => updateFooter({ copyright: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              {fieldLabel(
                'Texto informativo (lado direito)',
                'footerBottomInfo'
              )}
              <input
                type="text"
                value={f.bottomInfo}
                onChange={(e) => updateFooter({ bottomInfo: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-xs text-[#46534C]">
                Alinhamento e negrito dos links
              </span>
              <FormatToolbar
                label="Links do rodapé"
                value={siteConfig.textStyles?.footerLinks}
                onChange={(next) => updateStyle('footerLinks', next)}
              />
            </div>
          </div>

          <p className="text-[11px] text-[#66736C] pt-2 border-t border-[#E3E0D8] flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 text-[#9A6F1C] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              O micro cadeado discreto no canto inferior direito permanece ativo por segurança para permitir o retorno ao Painel do Administrador.
            </span>
          </p>
        </div>
      </div>

      {/* Columns Links Editors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {renderLinkEditor(
          'navLinks',
          'Coluna 2 — Navegação',
          'navTitle',
          'footerNavTitle'
        )}
        {renderLinkEditor(
          'accessLinks',
          'Coluna 3 — Acesso e Privacidade',
          'accessTitle',
          'footerAccessTitle'
        )}
      </div>
    </div>
  );
}
