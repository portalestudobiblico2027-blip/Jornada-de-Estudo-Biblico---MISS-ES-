import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
} from 'lucide-react';
import type { TextAlignOption, TextStyleSetting } from '../types';

interface FormatToolbarProps {
  label?: string;
  value?: TextStyleSetting;
  onChange: (next: TextStyleSetting) => void;
}

const ALIGN_OPTIONS: Array<{
  id: TextAlignOption;
  title: string;
  icon: typeof AlignLeft;
}> = [
  { id: 'left', title: 'Alinhar à esquerda', icon: AlignLeft },
  { id: 'center', title: 'Centralizar', icon: AlignCenter },
  { id: 'right', title: 'Alinhar à direita', icon: AlignRight },
  { id: 'justify', title: 'Justificar', icon: AlignJustify },
];

/**
 * Minimal alignment + bold toolbar for ONE PAGE text blocks.
 * Deliberately excludes font pickers to preserve the existing visual identity.
 */
export function FormatToolbar({ label, value, onChange }: FormatToolbarProps) {
  const currentAlign = value?.align;
  const currentBold = value?.bold;

  const toggleAlign = (align: TextAlignOption) => {
    onChange({
      ...value,
      align: currentAlign === align ? undefined : align,
    });
  };

  const toggleBold = () => {
    onChange({
      ...value,
      bold: currentBold === true ? false : currentBold === false ? undefined : true,
    });
  };

  return (
    <div
      className="inline-flex items-center gap-0.5 bg-[#F2F0EA] border border-[#E3E0D8] rounded-md p-0.5"
      role="group"
      aria-label={label ? `Formatação de ${label}` : 'Alinhamento e negrito'}
    >
      {ALIGN_OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = currentAlign === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            title={opt.title}
            aria-label={opt.title}
            aria-pressed={active}
            onClick={() => toggleAlign(opt.id)}
            className={`w-6 h-6 inline-flex items-center justify-center rounded transition-colors cursor-pointer ${
              active
                ? 'bg-[#1B5E3C] text-white'
                : 'text-[#46534C] hover:bg-white hover:text-[#17201B]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        );
      })}
      <span className="w-px h-4 bg-[#CDC8BC] mx-0.5" aria-hidden="true" />
      <button
        type="button"
        title={
          currentBold === true
            ? 'Negrito ativo (clique para normal)'
            : currentBold === false
            ? 'Normal (clique para padrão)'
            : 'Aplicar negrito'
        }
        aria-label="Alternar negrito"
        aria-pressed={currentBold === true}
        onClick={toggleBold}
        className={`w-6 h-6 inline-flex items-center justify-center rounded transition-colors cursor-pointer ${
          currentBold === true
            ? 'bg-[#1B5E3C] text-white'
            : currentBold === false
            ? 'bg-white text-[#9A6F1C] ring-1 ring-[#9A6F1C]/40'
            : 'text-[#46534C] hover:bg-white hover:text-[#17201B]'
        }`}
      >
        <Bold className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
