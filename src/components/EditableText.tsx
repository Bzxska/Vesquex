import React from 'react';
import { useStore } from '../context/StoreContext';
import type { TextFontChoice, TextOffsetOverride, TextStyleOverride } from '../types/vesquex';

interface EditableTextProps {
  k: string;
  fallback: string;
  label?: string;
  multiline?: boolean;
  className?: string;
}

const FONT_FAMILY_MAP: Record<Exclude<TextFontChoice, 'default'>, string> = {
  display: 'var(--font-display)',
  sans: 'var(--font-sans)',
  mono: 'var(--font-mono)',
};

export function resolveEditableTextStyle(
  styleOverride?: TextStyleOverride,
  offsetOverride?: TextOffsetOverride,
): React.CSSProperties | undefined {
  const font = styleOverride?.font;
  const scale = typeof styleOverride?.scale === 'number' ? styleOverride.scale : 1;
  const x = typeof offsetOverride?.x === 'number' ? offsetOverride.x : 0;
  const y = typeof offsetOverride?.y === 'number' ? offsetOverride.y : 0;

  const hasFont = Boolean(font && font !== 'default' && font in FONT_FAMILY_MAP);
  const hasScale = Math.abs(scale - 1) > 0.005;
  const hasOffset = x !== 0 || y !== 0;

  if (!hasFont && !hasScale && !hasOffset) {
    return undefined;
  }

  const style: React.CSSProperties = {};
  if (hasFont && font && font !== 'default') {
    style.fontFamily = FONT_FAMILY_MAP[font];
  }
  if (hasScale) {
    style.fontSize = `${Math.round(scale * 100)}%`;
  }
  if (hasOffset) {
    style.display = 'inline-block';
    style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }
  return style;
}

export function EditableText({
  k,
  fallback,
  label,
  multiline = false,
  className,
}: EditableTextProps) {
  const {
    storeConfig,
    isTextEditMode,
    canEditAdmin,
    selectedTextKey,
    selectTextKey,
    textEditorDraft,
  } = useStore();

  const editing = isTextEditMode && canEditAdmin;
  const activeContent = editing ? textEditorDraft.siteContent : storeConfig.siteContent;
  const activeStyles = editing ? textEditorDraft.textStyles : storeConfig.textStyles;
  const activeOffsets = editing ? textEditorDraft.textOffsets : storeConfig.textOffsets;

  const rawValue = activeContent?.[k];
  const displayValue = typeof rawValue === 'string' && rawValue.length > 0 ? rawValue : fallback;
  const inlineStyle = resolveEditableTextStyle(activeStyles?.[k], activeOffsets?.[k]);

  if (!editing) {
    if (!inlineStyle && !className) {
      return <>{displayValue}</>;
    }
    return (
      <span className={className} style={inlineStyle}>
        {displayValue}
      </span>
    );
  }

  const isSelected = selectedTextKey === k;

  const handleSelect = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.preventDefault();
    e.stopPropagation();
    selectTextKey(k, {
      label: label || k,
      fallback,
      multiline,
    });
  };

  return (
    <span
      role="button"
      tabIndex={0}
      data-editable-key={k}
      onClick={handleSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          handleSelect(e);
        }
      }}
      title={label ? `${label} — дараад засна уу` : 'Дараад засна уу'}
      style={inlineStyle}
      className={`relative inline-block cursor-text transition-[outline,box-shadow,background-color] duration-150 ${
        isSelected
          ? 'outline-2 outline-offset-3 outline-[#FF4D5A] bg-[#FF4D5A]/12 shadow-[0_0_20px_-6px_rgba(255,77,90,0.65)]'
          : 'outline-1 outline-dashed outline-offset-2 outline-[#FF4D5A]/55 hover:outline-solid hover:outline-[#FF4D5A] hover:bg-[#FF4D5A]/10'
      } ${className || ''}`}
    >
      {displayValue}
    </span>
  );
}
