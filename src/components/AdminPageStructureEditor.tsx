import { useState } from 'react';
import {
  Calendar,
  HelpCircle,
  LayoutTemplate,
  ListChecks,
  PanelBottom,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { DEFAULT_SITE_CONFIG } from '../lib/siteConfig';
import type { SiteConfig, TextStyleSetting } from '../types';
import { AdminFooterEditor } from './AdminFooterEditor';
import { FormatToolbar } from './FormatToolbar';
import { LogoUploaderField, OFFICIAL_HD_LOGO_PATH } from './LogoUploaderField';
import { ManualPdfManager } from './ManualPdfManager';

type SectionSubTab =
  | 'hero'
  | 'vision'
  | 'journey'
  | 'calendar'
  | 'sections'
  | 'faq'
  | 'footer';

interface AdminPageStructureEditorProps {
  siteConfig: SiteConfig;
  onChange: (next: SiteConfig) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function AdminPageStructureEditor({
  siteConfig,
  onChange,
  onNotify,
}: AdminPageStructureEditorProps) {
  const [subTab, setSubTab] = useState<SectionSubTab>('hero');

  const updateStyle = (key: string, nextStyle: TextStyleSetting) => {
    onChange({
      ...siteConfig,
      textStyles: {
        ...siteConfig.textStyles,
        [key]: nextStyle,
      },
    });
  };

  const resetAllStyles = () => {
    onChange({
      ...siteConfig,
      textStyles: {},
    });
    onNotify('Alinhamentos e negritos restaurados ao padrão.', 'success');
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-2xl font-semibold text-[#17201B]">
            Estrutura da Página (ONE PAGE)
          </h2>
          <p className="text-xs text-[#66736C] mt-1">
            Edite todos os textos, calendário e perguntas frequentes, além de
            ajustar alinhamento e negrito sem alterar o layout visual.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onChange({
                ...DEFAULT_SITE_CONFIG,
                updatedAtIso: new Date().toISOString(),
              });
              onNotify(
                'Textos oficiais restaurados! Clique em SALVAR para confirmar na nuvem.',
                'success'
              );
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1B5E3C] bg-[#ECF4EF] border border-[#1B5E3C]/25 hover:bg-[#dcebe2] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Restaurar textos oficiais</span>
          </button>
          <button
            type="button"
            onClick={resetAllStyles}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#46534C] bg-white border border-[#CDC8BC] hover:border-[#1B5E3C] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Restaurar alinhamentos</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex items-center gap-1 p-1 bg-[#F2F0EA] border border-[#E3E0D8] rounded-lg min-w-max">
          {(
            [
              { id: 'hero', label: 'Projeto e Hero', icon: LayoutTemplate },
              { id: 'vision', label: 'Visão e Ministração', icon: LayoutTemplate },
              { id: 'journey', label: 'Como Funciona', icon: ListChecks },
              { id: 'calendar', label: 'Calendário Semestral', icon: Calendar },
              { id: 'sections', label: 'Seções e Cabeçalhos', icon: LayoutTemplate },
              { id: 'faq', label: 'Perguntas Frequentes', icon: HelpCircle },
              { id: 'footer', label: 'Rodapé', icon: PanelBottom },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  subTab === item.id
                    ? 'bg-white text-[#17201B] shadow-sm'
                    : 'text-[#46534C] hover:text-[#17201B]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── Hero & Dados Gerais ─── */}
      {subTab === 'hero' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4">
            <h3 className="font-editorial text-xl font-semibold text-[#17201B]">
              Apresentação Principal (Hero)
            </h3>

            <div>
              {fieldLabel('Sobretítulo (Departamento)', 'heroEyebrow')}
              <input
                type="text"
                value={siteConfig.hero.eyebrow}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    hero: { ...siteConfig.hero, eyebrow: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>

            <div>
              {fieldLabel('Título principal', 'heroTitle')}
              <input
                type="text"
                value={siteConfig.hero.title}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    hero: { ...siteConfig.hero, title: e.target.value },
                  })
                }
                className={inputClass}
              />
              <p className="mt-1.5 text-[11px] text-[#66736C]">
                Exibido em fonte <strong>Arial Black</strong>, caixa alta, justificado em até 2 linhas retas, com o ordinal formatado automaticamente como <strong>1ª</strong>.
              </p>
            </div>

            <div>
              {fieldLabel('Descrição de apresentação', 'heroSubtitle')}
              <textarea
                rows={4}
                value={siteConfig.hero.subtitle}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    hero: { ...siteConfig.hero, subtitle: e.target.value },
                  })
                }
                className={`${inputClass} resize-y`}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                {fieldLabel('Rótulo da ministração', 'heroInstructor')}
                <input
                  type="text"
                  value={siteConfig.hero.instructorLabel}
                  onChange={(e) =>
                    onChange({
                      ...siteConfig,
                      hero: {
                        ...siteConfig.hero,
                        instructorLabel: e.target.value,
                      },
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                {fieldLabel('Nome do ministrante')}
                <input
                  type="text"
                  value={siteConfig.hero.instructorName}
                  onChange={(e) =>
                    onChange({
                      ...siteConfig,
                      hero: {
                        ...siteConfig.hero,
                        instructorName: e.target.value,
                      },
                    })
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                {fieldLabel('Texto do botão principal')}
                <input
                  type="text"
                  value={siteConfig.hero.primaryCta}
                  onChange={(e) =>
                    onChange({
                      ...siteConfig,
                      hero: { ...siteConfig.hero, primaryCta: e.target.value },
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                {fieldLabel('Texto do botão secundário')}
                <input
                  type="text"
                  value={siteConfig.hero.secondaryCta}
                  onChange={(e) =>
                    onChange({
                      ...siteConfig,
                      hero: { ...siteConfig.hero, secondaryCta: e.target.value },
                    })
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              {fieldLabel('Versículo / Citação bíblica', 'heroQuote')}
              <textarea
                rows={2}
                value={siteConfig.hero.quote}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    hero: { ...siteConfig.hero, quote: e.target.value },
                  })
                }
                className={`${inputClass} resize-y`}
              />
            </div>

            <div>
              {fieldLabel('Referência bíblica', 'heroQuoteRef')}
              <input
                type="text"
                value={siteConfig.hero.quoteRef}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    hero: { ...siteConfig.hero, quoteRef: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6 self-start">
            <div className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4">
              <h3 className="font-editorial text-xl font-semibold text-[#17201B]">
                Logo Oficial (MISSÕES)
              </h3>
              <LogoUploaderField
                title="Logo da Página Principal (ONE PAGE)"
                logoUrl={siteConfig.hero.logoUrl || OFFICIAL_HD_LOGO_PATH}
                logoAlt={siteConfig.hero.logoAlt || 'Logotipo oficial da Secretaria de Missões'}
                onChangeUrl={(nextUrl) =>
                  onChange({
                    ...siteConfig,
                    hero: { ...siteConfig.hero, logoUrl: nextUrl },
                  })
                }
                onChangeAlt={(nextAlt) =>
                  onChange({
                    ...siteConfig,
                    hero: { ...siteConfig.hero, logoAlt: nextAlt },
                  })
                }
                syncOtherLabel="Usar também no rodapé"
                onSyncOther={() => {
                  const chosenUrl = siteConfig.hero.logoUrl || OFFICIAL_HD_LOGO_PATH;
                  onChange({
                    ...siteConfig,
                    footer: {
                      ...siteConfig.footer,
                      logoUrl: chosenUrl,
                      logoAlt: siteConfig.hero.logoAlt || siteConfig.footer.logoAlt,
                    },
                  });
                  onNotify('Mesmo logotipo aplicado ao rodapé!', 'success');
                }}
                onNotify={onNotify}
              />
            </div>

            <div className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-editorial text-xl font-semibold text-[#17201B]">
                  Faixa de Dados Gerais
                </h3>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[#66736C]">Rótulos:</span>
                <FormatToolbar
                  label="Rótulos da faixa de dados"
                  value={siteConfig.textStyles?.specsLabel}
                  onChange={(next) => updateStyle('specsLabel', next)}
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <span className="text-[11px] text-[#66736C]">Valores:</span>
              <FormatToolbar
                label="Valores da faixa de dados"
                value={siteConfig.textStyles?.specsValue}
                onChange={(next) => updateStyle('specsValue', next)}
              />
            </div>

            <div className="space-y-3 pt-1">
              {siteConfig.specs.map((spec, idx) => (
                <div
                  key={spec.id || idx}
                  className="grid grid-cols-2 gap-3 p-3 bg-[#FAF9F6] border border-[#E3E0D8] rounded-lg"
                >
                  <div>
                    <label className="block text-[11px] font-medium text-[#66736C] mb-1">
                      Rótulo
                    </label>
                    <input
                      type="text"
                      value={spec.label}
                      onChange={(e) => {
                        const nextSpecs = [...siteConfig.specs];
                        nextSpecs[idx] = { ...spec, label: e.target.value };
                        onChange({ ...siteConfig, specs: nextSpecs });
                      }}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#66736C] mb-1">
                      Valor
                    </label>
                    <input
                      type="text"
                      value={spec.value}
                      onChange={(e) => {
                        const nextSpecs = [...siteConfig.specs];
                        nextSpecs[idx] = { ...spec, value: e.target.value };
                        onChange({ ...siteConfig, specs: nextSpecs });
                      }}
                      className={inputClass}
                    />
                  </div>
                </div>
              ))}
            </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── Visão & Ministração ─── */}
      {subTab === 'vision' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4">
            <h3 className="font-editorial text-xl font-semibold text-[#17201B]">
              Visão do Projeto e Pilares
            </h3>

            <div>
              {fieldLabel('Sobretítulo', 'visionEyebrow')}
              <input
                type="text"
                value={siteConfig.vision.eyebrow}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    vision: { ...siteConfig.vision, eyebrow: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>

            <div>
              {fieldLabel('Título da seção', 'visionTitle')}
              <input
                type="text"
                value={siteConfig.vision.title}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    vision: { ...siteConfig.vision, title: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>

            <div>
              {fieldLabel('Descrição', 'visionDescription')}
              <textarea
                rows={3}
                value={siteConfig.vision.description}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    vision: {
                      ...siteConfig.vision,
                      description: e.target.value,
                    },
                  })
                }
                className={`${inputClass} resize-y`}
              />
            </div>

            <div className="pt-3 border-t border-[#E3E0D8] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#9A6F1C]">
                  4 Pilares do Projeto
                </p>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-[#66736C]">Título:</span>
                    <FormatToolbar
                      label="Títulos dos pilares"
                      value={siteConfig.textStyles?.pillarsTitle}
                      onChange={(next) => updateStyle('pillarsTitle', next)}
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-[#66736C]">Texto:</span>
                    <FormatToolbar
                      label="Descrições dos pilares"
                      value={siteConfig.textStyles?.pillarsText}
                      onChange={(next) => updateStyle('pillarsText', next)}
                    />
                  </div>
                </div>
              </div>

              {siteConfig.vision.pillars.map((pillar, idx) => (
                <div
                  key={pillar.id || idx}
                  className="p-3 bg-[#FAF9F6] border border-[#E3E0D8] rounded-lg space-y-2"
                >
                  <input
                    type="text"
                    value={pillar.title}
                    onChange={(e) => {
                      const nextPillars = [...siteConfig.vision.pillars];
                      nextPillars[idx] = { ...pillar, title: e.target.value };
                      onChange({
                        ...siteConfig,
                        vision: { ...siteConfig.vision, pillars: nextPillars },
                      });
                    }}
                    className={inputClass}
                    placeholder="Título do pilar"
                  />
                  <input
                    type="text"
                    value={pillar.text}
                    onChange={(e) => {
                      const nextPillars = [...siteConfig.vision.pillars];
                      nextPillars[idx] = { ...pillar, text: e.target.value };
                      onChange({
                        ...siteConfig,
                        vision: { ...siteConfig.vision, pillars: nextPillars },
                      });
                    }}
                    className={inputClass}
                    placeholder="Descrição breve"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4 self-start">
            <h3 className="font-editorial text-xl font-semibold text-[#17201B]">
              Idealização e Ministração
            </h3>

            <div>
              {fieldLabel('Sobretítulo', 'instructorEyebrow')}
              <input
                type="text"
                value={siteConfig.vision.instructorEyebrow}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    vision: {
                      ...siteConfig.vision,
                      instructorEyebrow: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>

            <div>
              {fieldLabel('Nome do ministrante', 'instructorName')}
              <input
                type="text"
                value={siteConfig.vision.instructorName}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    vision: {
                      ...siteConfig.vision,
                      instructorName: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>

            <div>
              {fieldLabel('Departamento', 'instructorDept')}
              <input
                type="text"
                value={siteConfig.vision.instructorDept}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    vision: {
                      ...siteConfig.vision,
                      instructorDept: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>

            <div>
              {fieldLabel('Texto de apresentação', 'instructorBio')}
              <textarea
                rows={4}
                value={siteConfig.vision.instructorBio}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    vision: {
                      ...siteConfig.vision,
                      instructorBio: e.target.value,
                    },
                  })
                }
                className={`${inputClass} resize-y`}
              />
            </div>

            <div>
              {fieldLabel('Destaques (um por linha)')}
              <textarea
                rows={3}
                value={siteConfig.vision.highlights.join('\n')}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    vision: {
                      ...siteConfig.vision,
                      highlights: e.target.value.split('\n'),
                    },
                  })
                }
                className={`${inputClass} resize-y`}
              />
            </div>
          </div>
        </div>
      )}

      {/* ─── Jornada do Aluno (6 Passos) ─── */}
      {subTab === 'journey' && (
        <div className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              {fieldLabel('Sobretítulo', 'journeyEyebrow')}
              <input
                type="text"
                value={siteConfig.journey.eyebrow}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    journey: { ...siteConfig.journey, eyebrow: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>
            <div>
              {fieldLabel('Título da seção', 'journeyTitle')}
              <input
                type="text"
                value={siteConfig.journey.title}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    journey: { ...siteConfig.journey, title: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>
          </div>

          <div>
            {fieldLabel('Subtítulo', 'journeySubtitle')}
            <input
              type="text"
              value={siteConfig.journey.subtitle}
              onChange={(e) =>
                onChange({
                  ...siteConfig,
                  journey: { ...siteConfig.journey, subtitle: e.target.value },
                })
              }
              className={inputClass}
            />
          </div>

          <div className="pt-4 border-t border-[#E3E0D8]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="font-editorial text-lg font-semibold text-[#17201B]">
                Passos da Jornada
              </h3>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-[#66736C]">Títulos:</span>
                  <FormatToolbar
                    label="Títulos dos passos"
                    value={siteConfig.textStyles?.journeyStepTitle}
                    onChange={(next) => updateStyle('journeyStepTitle', next)}
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-[#66736C]">Descrições:</span>
                  <FormatToolbar
                    label="Descrições dos passos"
                    value={siteConfig.textStyles?.journeyStepDesc}
                    onChange={(next) => updateStyle('journeyStepDesc', next)}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {siteConfig.journey.steps.map((step, idx) => (
                <div
                  key={step.id || idx}
                  className="p-4 bg-[#FAF9F6] border border-[#E3E0D8] rounded-lg space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={step.num}
                      onChange={(e) => {
                        const next = [...siteConfig.journey.steps];
                        next[idx] = { ...step, num: e.target.value };
                        onChange({
                          ...siteConfig,
                          journey: { ...siteConfig.journey, steps: next },
                        });
                      }}
                      className="w-16 px-2.5 py-2 text-xs font-mono text-center bg-white border border-[#CDC8BC] rounded-lg"
                    />
                    <input
                      type="text"
                      value={step.title}
                      onChange={(e) => {
                        const next = [...siteConfig.journey.steps];
                        next[idx] = { ...step, title: e.target.value };
                        onChange({
                          ...siteConfig,
                          journey: { ...siteConfig.journey, steps: next },
                        });
                      }}
                      className={inputClass}
                      placeholder="Título do passo"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={step.desc}
                    onChange={(e) => {
                      const next = [...siteConfig.journey.steps];
                      next[idx] = { ...step, desc: e.target.value };
                      onChange({
                        ...siteConfig,
                        journey: { ...siteConfig.journey, steps: next },
                      });
                    }}
                    className={`${inputClass} resize-y`}
                    placeholder="Descrição do passo"
                  />
                </div>
              ))}
            </div>
          </div>

          <ManualPdfManager
            siteConfig={siteConfig}
            onChange={onChange}
            onNotify={onNotify}
            inputClass={inputClass}
          />
        </div>
      )}

      {/* ─── Calendário Semestral ─── */}
      {subTab === 'calendar' && (
        <div className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              {fieldLabel('Sobretítulo', 'calendarEyebrow')}
              <input
                type="text"
                value={siteConfig.calendarSection.eyebrow}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    calendarSection: {
                      ...siteConfig.calendarSection,
                      eyebrow: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>
            <div>
              {fieldLabel('Título da seção', 'calendarTitle')}
              <input
                type="text"
                value={siteConfig.calendarSection.title}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    calendarSection: {
                      ...siteConfig.calendarSection,
                      title: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>
          </div>

          <div>
            {fieldLabel('Descrição da seção', 'calendarSubtitle')}
            <textarea
              rows={2}
              value={siteConfig.calendarSection.subtitle}
              onChange={(e) =>
                onChange({
                  ...siteConfig,
                  calendarSection: {
                    ...siteConfig.calendarSection,
                    subtitle: e.target.value,
                  },
                })
              }
              className={`${inputClass} resize-y`}
            />
          </div>

          <div className="pt-4 border-t border-[#E3E0D8] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="font-editorial text-lg font-semibold text-[#17201B]">
                  Meses e Etapas ({siteConfig.calendarSection.slots.length})
                </h3>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-[#66736C]">Títulos:</span>
                  <FormatToolbar
                    label="Títulos do calendário"
                    value={siteConfig.textStyles?.calendarSlotTitle}
                    onChange={(next) => updateStyle('calendarSlotTitle', next)}
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-[#66736C]">Descrições:</span>
                  <FormatToolbar
                    label="Descrições do calendário"
                    value={siteConfig.textStyles?.calendarSlotDesc}
                    onChange={(next) => updateStyle('calendarSlotDesc', next)}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const nextNum = String(
                    siteConfig.calendarSection.slots.length + 1
                  ).padStart(2, '0');
                  onChange({
                    ...siteConfig,
                    calendarSection: {
                      ...siteConfig.calendarSection,
                      slots: [
                        ...siteConfig.calendarSection.slots,
                        {
                          id: `cal-${Date.now()}`,
                          num: nextNum,
                          month: 'jul. 2027',
                          title: 'Nova etapa do calendário',
                          desc: 'Descreva os estudos e atividades previstos para este mês.',
                          deliverable: 'Apostila + Avaliação',
                        },
                      ],
                    },
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Adicionar mês</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {siteConfig.calendarSection.slots.map((slot, idx) => (
                <div
                  key={slot.id || idx}
                  className="p-4 bg-[#FAF9F6] border border-[#E3E0D8] rounded-lg space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-1">
                      <input
                        type="text"
                        value={slot.num}
                        onChange={(e) => {
                          const next = [...siteConfig.calendarSection.slots];
                          next[idx] = { ...slot, num: e.target.value };
                          onChange({
                            ...siteConfig,
                            calendarSection: {
                              ...siteConfig.calendarSection,
                              slots: next,
                            },
                          });
                        }}
                        className="w-14 px-2 py-1.5 text-xs font-mono text-center bg-white border border-[#CDC8BC] rounded-md"
                      />
                      <input
                        type="text"
                        value={slot.month}
                        onChange={(e) => {
                          const next = [...siteConfig.calendarSection.slots];
                          next[idx] = { ...slot, month: e.target.value };
                          onChange({
                            ...siteConfig,
                            calendarSection: {
                              ...siteConfig.calendarSection,
                              slots: next,
                            },
                          });
                        }}
                        className="w-28 px-2.5 py-1.5 text-xs bg-white border border-[#CDC8BC] rounded-md"
                        placeholder="ex.: jan. 2027"
                      />
                    </div>
                    {siteConfig.calendarSection.slots.length > 1 && (
                      <button
                        type="button"
                        aria-label="Remover mês do calendário"
                        onClick={() => {
                          const next = siteConfig.calendarSection.slots.filter(
                            (_, i) => i !== idx
                          );
                          onChange({
                            ...siteConfig,
                            calendarSection: {
                              ...siteConfig.calendarSection,
                              slots: next,
                            },
                          });
                        }}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={slot.title}
                    onChange={(e) => {
                      const next = [...siteConfig.calendarSection.slots];
                      next[idx] = { ...slot, title: e.target.value };
                      onChange({
                        ...siteConfig,
                        calendarSection: {
                          ...siteConfig.calendarSection,
                          slots: next,
                        },
                      });
                    }}
                    className={inputClass}
                    placeholder="Título da etapa"
                  />
                  <textarea
                    rows={2}
                    value={slot.desc}
                    onChange={(e) => {
                      const next = [...siteConfig.calendarSection.slots];
                      next[idx] = { ...slot, desc: e.target.value };
                      onChange({
                        ...siteConfig,
                        calendarSection: {
                          ...siteConfig.calendarSection,
                          slots: next,
                        },
                      });
                    }}
                    className={`${inputClass} resize-y`}
                    placeholder="Descrição"
                  />
                  <input
                    type="text"
                    value={slot.deliverable}
                    onChange={(e) => {
                      const next = [...siteConfig.calendarSection.slots];
                      next[idx] = { ...slot, deliverable: e.target.value };
                      onChange({
                        ...siteConfig,
                        calendarSection: {
                          ...siteConfig.calendarSection,
                          slots: next,
                        },
                      });
                    }}
                    className={inputClass}
                    placeholder="Entrega prevista"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ─── Cabeçalhos de Cursos, Mural e Inscrição ─── */}
      {subTab === 'sections' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4">
            <h3 className="font-editorial text-xl font-semibold text-[#17201B]">
              Seção de Cursos
            </h3>
            <div>
              {fieldLabel('Sobretítulo', 'coursesEyebrow')}
              <input
                type="text"
                value={siteConfig.coursesSection.eyebrow}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    coursesSection: {
                      ...siteConfig.coursesSection,
                      eyebrow: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>
            <div>
              {fieldLabel('Título', 'coursesTitle')}
              <input
                type="text"
                value={siteConfig.coursesSection.title}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    coursesSection: {
                      ...siteConfig.coursesSection,
                      title: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>
            <div>
              {fieldLabel('Descrição', 'coursesSubtitle')}
              <textarea
                rows={3}
                value={siteConfig.coursesSection.subtitle}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    coursesSection: {
                      ...siteConfig.coursesSection,
                      subtitle: e.target.value,
                    },
                  })
                }
                className={`${inputClass} resize-y`}
              />
            </div>
            <div className="pt-3 border-t border-[#E3E0D8] space-y-2">
              <p className="text-[11px] font-semibold text-[#66736C] uppercase">
                Alinhamento dos cards de cursos
              </p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#46534C]">Título do curso</span>
                <FormatToolbar
                  label="Título do card de curso"
                  value={siteConfig.textStyles?.courseCardTitle}
                  onChange={(next) => updateStyle('courseCardTitle', next)}
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#46534C]">Descrição</span>
                <FormatToolbar
                  label="Descrição do card de curso"
                  value={siteConfig.textStyles?.courseCardDesc}
                  onChange={(next) => updateStyle('courseCardDesc', next)}
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4">
            <h3 className="font-editorial text-xl font-semibold text-[#17201B]">
              Seção Mural Virtual
            </h3>
            <div>
              {fieldLabel('Sobretítulo', 'muralEyebrow')}
              <input
                type="text"
                value={siteConfig.muralSection.eyebrow}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    muralSection: {
                      ...siteConfig.muralSection,
                      eyebrow: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>
            <div>
              {fieldLabel('Título', 'muralTitle')}
              <input
                type="text"
                value={siteConfig.muralSection.title}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    muralSection: {
                      ...siteConfig.muralSection,
                      title: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>
            <div>
              {fieldLabel('Descrição', 'muralSubtitle')}
              <textarea
                rows={3}
                value={siteConfig.muralSection.subtitle}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    muralSection: {
                      ...siteConfig.muralSection,
                      subtitle: e.target.value,
                    },
                  })
                }
                className={`${inputClass} resize-y`}
              />
            </div>
            <div className="pt-3 border-t border-[#E3E0D8] space-y-2">
              <p className="text-[11px] font-semibold text-[#66736C] uppercase">
                Alinhamento dos avisos
              </p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#46534C]">Título do aviso</span>
                <FormatToolbar
                  label="Título do aviso"
                  value={siteConfig.textStyles?.muralCardTitle}
                  onChange={(next) => updateStyle('muralCardTitle', next)}
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#46534C]">Resumo</span>
                <FormatToolbar
                  label="Resumo do aviso"
                  value={siteConfig.textStyles?.muralCardDesc}
                  onChange={(next) => updateStyle('muralCardDesc', next)}
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4">
            <h3 className="font-editorial text-xl font-semibold text-[#17201B]">
              Seção de Inscrição
            </h3>
            <div>
              {fieldLabel('Sobretítulo', 'regEyebrow')}
              <input
                type="text"
                value={siteConfig.registrationSection.eyebrow}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    registrationSection: {
                      ...siteConfig.registrationSection,
                      eyebrow: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>
            <div>
              {fieldLabel('Título', 'regTitle')}
              <input
                type="text"
                value={siteConfig.registrationSection.title}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    registrationSection: {
                      ...siteConfig.registrationSection,
                      title: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>
            <div>
              {fieldLabel('Descrição', 'regSubtitle')}
              <textarea
                rows={4}
                value={siteConfig.registrationSection.subtitle}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    registrationSection: {
                      ...siteConfig.registrationSection,
                      subtitle: e.target.value,
                    },
                  })
                }
                className={`${inputClass} resize-y`}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                onChange({
                  ...DEFAULT_SITE_CONFIG,
                  updatedAtIso: new Date().toISOString(),
                });
                onNotify(
                  'Textos restaurados ao modelo oficial. Clique em SALVAR para confirmar na nuvem.',
                  'success'
                );
              }}
              className="w-full py-2 text-xs font-medium text-[#46534C] bg-[#FAF9F6] border border-[#E3E0D8] hover:border-[#9A6F1C] rounded-lg cursor-pointer"
            >
              Restaurar textos padrão do projeto
            </button>
          </div>

          <div className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4">
            <h3 className="font-editorial text-xl font-semibold text-[#17201B]">
              Biblioteca PDF e Avaliações
            </h3>
            <div>
              {fieldLabel('Sobretítulo', 'resourcesEyebrow')}
              <input
                type="text"
                value={siteConfig.resourcesSection.eyebrow}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    resourcesSection: {
                      ...siteConfig.resourcesSection,
                      eyebrow: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>
            <div>
              {fieldLabel('Título', 'resourcesTitle')}
              <input
                type="text"
                value={siteConfig.resourcesSection.title}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    resourcesSection: {
                      ...siteConfig.resourcesSection,
                      title: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>
            <div>
              {fieldLabel('Descrição', 'resourcesSubtitle')}
              <textarea
                rows={3}
                value={siteConfig.resourcesSection.subtitle}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    resourcesSection: {
                      ...siteConfig.resourcesSection,
                      subtitle: e.target.value,
                    },
                  })
                }
                className={`${inputClass} resize-y`}
              />
            </div>
          </div>

          <div className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4 lg:col-span-2">
            <h3 className="font-editorial text-xl font-semibold text-[#17201B]">
              Seção Canal de Dúvidas
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                {fieldLabel('Sobretítulo', 'doubtsEyebrow')}
                <input
                  type="text"
                  value={siteConfig.doubtsSection.eyebrow}
                  onChange={(e) =>
                    onChange({
                      ...siteConfig,
                      doubtsSection: {
                        ...siteConfig.doubtsSection,
                        eyebrow: e.target.value,
                      },
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                {fieldLabel('Título', 'doubtsTitle')}
                <input
                  type="text"
                  value={siteConfig.doubtsSection.title}
                  onChange={(e) =>
                    onChange({
                      ...siteConfig,
                      doubtsSection: {
                        ...siteConfig.doubtsSection,
                        title: e.target.value,
                      },
                    })
                  }
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              {fieldLabel('Descrição', 'doubtsSubtitle')}
              <textarea
                rows={2}
                value={siteConfig.doubtsSection.subtitle}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    doubtsSection: {
                      ...siteConfig.doubtsSection,
                      subtitle: e.target.value,
                    },
                  })
                }
                className={`${inputClass} resize-y`}
              />
            </div>
          </div>
        </div>
      )}

      {/* ─── Perguntas Frequentes (Tire suas dúvidas) ─── */}
      {subTab === 'faq' && (
        <div className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              {fieldLabel('Sobretítulo', 'faqEyebrow')}
              <input
                type="text"
                value={siteConfig.faqSection.eyebrow}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    faqSection: {
                      ...siteConfig.faqSection,
                      eyebrow: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>
            <div>
              {fieldLabel('Título da seção', 'faqTitle')}
              <input
                type="text"
                value={siteConfig.faqSection.title}
                onChange={(e) =>
                  onChange({
                    ...siteConfig,
                    faqSection: {
                      ...siteConfig.faqSection,
                      title: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#E3E0D8] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="font-editorial text-lg font-semibold text-[#17201B]">
                  Perguntas e Respostas ({siteConfig.faqSection.items.length})
                </h3>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-[#66736C]">Pergunta:</span>
                  <FormatToolbar
                    label="Perguntas frequentes"
                    value={siteConfig.textStyles?.faqQuestion}
                    onChange={(next) => updateStyle('faqQuestion', next)}
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-[#66736C]">Resposta:</span>
                  <FormatToolbar
                    label="Respostas frequentes"
                    value={siteConfig.textStyles?.faqAnswer}
                    onChange={(next) => updateStyle('faqAnswer', next)}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...siteConfig,
                    faqSection: {
                      ...siteConfig.faqSection,
                      items: [
                        ...siteConfig.faqSection.items,
                        {
                          id: `faq-${Date.now()}`,
                          q: 'Nova pergunta frequente',
                          a: 'Escreva aqui uma resposta clara e acolhedora em português.',
                        },
                      ],
                    },
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Nova pergunta</span>
              </button>
            </div>

            <div className="space-y-3">
              {siteConfig.faqSection.items.map((item, idx) => (
                <div
                  key={item.id || idx}
                  className="p-4 bg-[#FAF9F6] border border-[#E3E0D8] rounded-lg space-y-2.5"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item.q}
                      onChange={(e) => {
                        const next = [...siteConfig.faqSection.items];
                        next[idx] = { ...item, q: e.target.value };
                        onChange({
                          ...siteConfig,
                          faqSection: {
                            ...siteConfig.faqSection,
                            items: next,
                          },
                        });
                      }}
                      className={inputClass}
                      placeholder="Pergunta"
                    />
                    {siteConfig.faqSection.items.length > 1 && (
                      <button
                        type="button"
                        aria-label="Excluir pergunta"
                        onClick={() => {
                          const next = siteConfig.faqSection.items.filter(
                            (_, i) => i !== idx
                          );
                          onChange({
                            ...siteConfig,
                            faqSection: {
                              ...siteConfig.faqSection,
                              items: next,
                            },
                          });
                        }}
                        className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#991B1B] hover:bg-[#FEF2F2] shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={2}
                    value={item.a}
                    onChange={(e) => {
                      const next = [...siteConfig.faqSection.items];
                      next[idx] = { ...item, a: e.target.value };
                      onChange({
                        ...siteConfig,
                        faqSection: {
                          ...siteConfig.faqSection,
                          items: next,
                        },
                      });
                    }}
                    className={`${inputClass} resize-y`}
                    placeholder="Resposta"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ─── Rodapé (100% Editável) ─── */}
      {subTab === 'footer' && (
        <AdminFooterEditor
          siteConfig={siteConfig}
          onChange={onChange}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
