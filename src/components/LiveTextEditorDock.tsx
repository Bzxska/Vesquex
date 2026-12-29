import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Minus,
  PanelBottom,
  PanelTop,
  Plus,
  RotateCcw,
  Save,
  Type,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { AppRoute, TextFontChoice } from '../types/vesquex';
import { tx } from '../utils/i18n';

interface FieldShortcut {
  key: string;
  label: string;
  fallback: string;
  multiline?: boolean;
}

const ROUTE_SHORTCUTS: Record<Exclude<AppRoute, '/admin'>, FieldShortcut[]> = {
  '/': [
    { key: 'heroEyebrow', label: 'Дээд бичвэр', fallback: 'Олон улсын захиалга · Өвлийн Капсул' },
    { key: 'heroHeadline', label: 'Үндсэн гарчиг', fallback: 'Vesquex Mongolia' },
    { key: 'heroSubcopy', label: 'Эшлэл / тайлбар', fallback: '“Хувцас бол зүгээр нэг өмсгөл биш — таны хэн болохыг чимээгүйгээр өгүүлэх хэв маяг.”', multiline: true },
    { key: 'heroPrimaryCta', label: 'Үндсэн товч', fallback: 'Бүх загвар үзэх' },
    { key: 'featuredEyebrow', label: 'Оддын дээд бичвэр', fallback: 'Студийн шууд худалдаа' },
    { key: 'featuredHeading', label: 'Оддын гарчиг', fallback: 'Онцлох Оддын Сүлжээ' },
    { key: 'featuredShippingText', label: 'Хүргэлтийн бичвэр', fallback: '4–10 хоногт хүргэнэ' },
    { key: 'featuredExploreLink', label: 'Бүх загвар товч', fallback: 'Бүх загварыг үзэх' },
    { key: 'sizingSectionHeading', label: 'Хэмжээ хэсгийн гарчиг', fallback: 'Таарах хэмжээгээ ол.' },
    { key: 'sizingSectionBody', label: 'Хэмжээ хэсгийн тайлбар', fallback: 'Өндөр, жингээр шууд тооцно.' },
  ],
  '/collection': [
    { key: 'collectionEyebrow', label: 'Дээд бичвэр', fallback: 'Vesquex Архив' },
    { key: 'collectionHeading', label: 'Хуудасны гарчиг', fallback: 'Бүх загвар' },
    { key: 'collectionFilterBtnLabel', label: 'Шүүлтүүр товч', fallback: 'Шүүлтүүр ба Ангилал' },
    { key: 'collectionEmptyTitle', label: 'Хоосон үеийн гарчиг', fallback: 'Сонгосон шүүлтүүрт тохирох загвар олдсонгүй.' },
    { key: 'collectionEmptyBody', label: 'Хоосон үеийн тайлбар', fallback: 'Хайлтын үг, хэмжээ эсвэл ангиллын шүүлтүүрээ цэвэрлээд дахин үзнэ үү.', multiline: true },
  ],
  '/sizing': [
    { key: 'sizingPageEyebrow', label: 'Дээд бичвэр', fallback: 'Vesquex Тооцоолуур · Өндөр ба Жингийн Тохиргоо' },
    { key: 'sizingPageHeading', label: 'Хуудасны гарчиг', fallback: 'Хэмжээний тооцоолуур' },
    { key: 'sizingCardTitle', label: 'Тооцоолуурын гарчиг', fallback: 'Таарах хэмжээгээ олох' },
  ],
};

export function LiveTextEditorDock() {
  const {
    lang,
    route,
    navigate,
    isTextEditMode,
    canEditAdmin,
    selectedTextKey,
    selectedTextMeta,
    selectTextKey,
    clearSelectedTextKey,
    textEditorDraft,
    textEditorDirty,
    textEditorSaving,
    textEditorFeedback,
    clearTextEditorFeedback,
    updateTextDraft,
    updateTextStyleDraft,
    updateTextOffsetDraft,
    resetTextFieldDraft,
    saveTextEditorDraft,
    exitTextEditMode,
  } = useStore();

  const [dockTop, setDockTop] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (selectedTextKey && collapsed) {
      setCollapsed(false);
    }
  }, [selectedTextKey, collapsed]);

  if (!isTextEditMode || !canEditAdmin) return null;

  const activeRoute: Exclude<AppRoute, '/admin'> = route === '/admin' ? '/' : route;
  const shortcuts = ROUTE_SHORTCUTS[activeRoute];
  const currentValue = selectedTextKey
    ? textEditorDraft.siteContent[selectedTextKey] ?? selectedTextMeta?.fallback ?? ''
    : '';
  const currentStyle = selectedTextKey ? textEditorDraft.textStyles[selectedTextKey] ?? {} : {};
  const currentOffset = selectedTextKey ? textEditorDraft.textOffsets[selectedTextKey] ?? {} : {};
  const currentFont: TextFontChoice = currentStyle.font ?? 'default';
  const currentScale = typeof currentStyle.scale === 'number' ? currentStyle.scale : 1;
  const offsetX = typeof currentOffset.x === 'number' ? currentOffset.x : 0;
  const offsetY = typeof currentOffset.y === 'number' ? currentOffset.y : 0;

  const nudge = (dx: number, dy: number, e: React.MouseEvent) => {
    if (!selectedTextKey) return;
    const step = e.shiftKey ? 1 : 4;
    updateTextOffsetDraft(selectedTextKey, offsetX + dx * step, offsetY + dy * step);
  };

  const handleSave = async () => {
    clearTextEditorFeedback();
    await saveTextEditorDraft();
  };

  return (
    <aside
      aria-label={tx(lang, 'Шууд текст засварлагч', 'Live text editor')}
      className={`fixed left-1/2 -translate-x-1/2 z-[70] w-[calc(100%-1.5rem)] max-w-[920px] ${
        dockTop ? 'top-16 md:top-18' : 'bottom-4 md:bottom-5'
      }`}
    >
      <div className="relative bg-[#070408]/96 backdrop-blur-md border border-white/22 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.92),0_0_0_1px_rgba(255,77,90,0.14)] text-[#F5F6FA]">
        {/* Signature Vesquex Architectural Corner Brackets */}
        <span className="pointer-events-none absolute -top-[1px] -left-[1px] w-2.5 h-2.5 border-t-2 border-l-2 border-[#FFFFFF]" aria-hidden="true" />
        <span className="pointer-events-none absolute -top-[1px] -right-[1px] w-2.5 h-2.5 border-t-2 border-r-2 border-[#FF4D5A]" aria-hidden="true" />
        <span className="pointer-events-none absolute -bottom-[1px] -left-[1px] w-2.5 h-2.5 border-b-2 border-l-2 border-[#FF4D5A]" aria-hidden="true" />
        <span className="pointer-events-none absolute -bottom-[1px] -right-[1px] w-2.5 h-2.5 border-b-2 border-r-2 border-[#FFFFFF]" aria-hidden="true" />

        {/* Top Control Bar */}
        <div className="px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 pr-2 border-r border-white/12">
              <span className="w-2 h-2 rotate-45 bg-[#FF4D5A] shadow-[0_0_10px_rgba(255,77,90,0.9)]" aria-hidden="true" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FFFFFF]">
                {tx(lang, 'Шууд засвар', 'Live Editor')}
              </span>
            </div>

            <div className="inline-flex items-center border border-white/15 bg-black/50 p-0.5">
              {(
                [
                  { id: '/', label: tx(lang, 'Нүүр', 'Home') },
                  { id: '/collection', label: tx(lang, 'Бүх загвар', 'Catalog') },
                  { id: '/sizing', label: tx(lang, 'Хэмжээ', 'Sizing') },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    clearSelectedTextKey();
                    navigate(tab.id);
                  }}
                  className={`px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeRoute === tab.id
                      ? 'y2k-chrome-btn font-bold'
                      : 'text-[#A6A9B8] hover:text-[#FFFFFF]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setDockTop((v) => !v)}
              title={dockTop ? tx(lang, 'Доор байрлуулах', 'Dock bottom') : tx(lang, 'Дээр байрлуулах', 'Dock top')}
              className="inline-flex items-center gap-1 h-8 px-2 border border-white/18 bg-white/[0.03] text-[11px] font-mono text-[#C8CAD6] hover:border-white/50 hover:text-[#FFFFFF] transition-colors cursor-pointer"
            >
              {dockTop ? <PanelBottom className="w-3.5 h-3.5" /> : <PanelTop className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">
                {dockTop ? tx(lang, 'Доор', 'Bottom') : tx(lang, 'Дээр', 'Top')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? tx(lang, 'Дэлгэх', 'Expand') : tx(lang, 'Хураах', 'Collapse')}
              className="inline-flex items-center justify-center w-8 h-8 border border-white/18 bg-white/[0.03] text-[#C8CAD6] hover:border-white/50 hover:text-[#FFFFFF] transition-colors cursor-pointer"
            >
              {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => exitTextEditMode(true)}
              className="inline-flex items-center gap-1 h-8 px-2.5 border border-white/22 bg-white/[0.04] text-[11px] font-semibold text-[#F5F6FA] hover:border-[#FF4D5A] hover:text-[#FF8590] transition-colors cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{tx(lang, 'Админ руу буцах', 'Back to Admin')}</span>
            </button>

            <button
              type="button"
              disabled={!textEditorDirty || textEditorSaving}
              onClick={() => void handleSave()}
              className={`y2k-chamfer inline-flex items-center gap-1.5 h-8 px-3.5 text-xs font-bold tracking-wide transition-all whitespace-nowrap cursor-pointer ${
                textEditorDirty && !textEditorSaving
                  ? 'y2k-chrome-btn'
                  : 'bg-white/10 text-white/40 cursor-not-allowed'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {textEditorSaving
                  ? tx(lang, 'Хадгалж байна...', 'Saving...')
                  : tx(lang, 'Хадгалах', 'Save')}
              </span>
            </button>
          </div>
        </div>

        {/* Status Feedback Banner */}
        {textEditorFeedback && (
          <div
            role="status"
            className={`px-4 py-1.5 text-[11px] font-mono flex items-center justify-between border-b border-white/10 ${
              textEditorFeedback.type === 'error'
                ? 'bg-[#210A11] text-[#FF8590]'
                : 'bg-[#0C1813] text-[#34D399]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {textEditorFeedback.type === 'success' && <Check className="w-3.5 h-3.5" />}
              {textEditorFeedback.text}
            </span>
            <button
              type="button"
              onClick={clearTextEditorFeedback}
              className="opacity-75 hover:opacity-100 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Body */}
        {!collapsed && (
          <div className="p-3 sm:p-4 flex flex-col gap-3">
            {selectedTextKey ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 min-w-0">
                    <Type className="w-3.5 h-3.5 text-[#FF4D5A] shrink-0" />
                    <span className="text-xs font-semibold text-[#FFFFFF] truncate">
                      {selectedTextMeta?.label || selectedTextKey}
                    </span>
                    <span className="font-mono text-[10px] text-[#8E91A2] tabular-nums shrink-0">
                      {currentValue.length}/400
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => resetTextFieldDraft(selectedTextKey)}
                      className="inline-flex items-center gap-1 px-2 py-1 border border-[#FF4D5A]/45 bg-[#210A11] text-[11px] font-mono text-[#FF8590] hover:border-[#FF4D5A] hover:text-[#FFFFFF] transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{tx(lang, 'Анхны утга', 'Reset')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={clearSelectedTextKey}
                      aria-label={tx(lang, 'Сонголтыг хаах', 'Deselect field')}
                      className="p-1 border border-white/15 text-[#9D9FAA] hover:text-[#FFFFFF] hover:border-white/50 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <textarea
                  rows={selectedTextMeta?.multiline ? 2 : 1}
                  maxLength={400}
                  value={currentValue}
                  onChange={(e) => updateTextDraft(selectedTextKey, e.target.value)}
                  className="w-full px-3 py-2 bg-[#040306] border border-white/25 text-sm text-[#FFFFFF] placeholder:text-[#6B6E80] focus:outline-none focus:border-[#FF4D5A] resize-y min-h-[40px]"
                />

                {/* Typography & Position Controls */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center pt-0.5">
                  {/* Font Picker */}
                  <div className="md:col-span-4 flex items-center gap-2 border border-white/15 bg-black/40 px-2.5 h-9">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#8E91A2] shrink-0">
                      {tx(lang, 'Фонт', 'Font')}
                    </span>
                    <select
                      aria-label={tx(lang, 'Фонт сонгох', 'Font family')}
                      value={currentFont}
                      onChange={(e) =>
                        updateTextStyleDraft(selectedTextKey, {
                          font: e.target.value as TextFontChoice,
                        })
                      }
                      className="flex-1 min-w-0 bg-transparent text-xs text-[#FFFFFF] focus:outline-none cursor-pointer"
                    >
                      <option value="default" className="bg-[#0B080C]">{tx(lang, 'Анхдагч фонт', 'Default')}</option>
                      <option value="display" className="bg-[#0B080C]">Unbounded (Display)</option>
                      <option value="sans" className="bg-[#0B080C]">Golos Text (Sans)</option>
                      <option value="mono" className="bg-[#0B080C]">JetBrains Mono</option>
                    </select>
                  </div>

                  {/* Size Scale Control */}
                  <div className="md:col-span-4 flex items-center gap-2 border border-white/15 bg-black/40 px-2.5 h-9">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#8E91A2] shrink-0">
                      {tx(lang, 'Хэмжээ', 'Size')}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateTextStyleDraft(selectedTextKey, {
                          scale: Math.max(0.6, Number((currentScale - 0.05).toFixed(2))),
                        })
                      }
                      className="p-0.5 text-[#C8CAD6] hover:text-[#FFFFFF] cursor-pointer"
                      aria-label="Decrease size"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="range"
                      min={60}
                      max={180}
                      step={5}
                      value={Math.round(currentScale * 100)}
                      onChange={(e) =>
                        updateTextStyleDraft(selectedTextKey, {
                          scale: Number(e.target.value) / 100,
                        })
                      }
                      className="flex-1 accent-[#FF4D5A] cursor-pointer"
                      aria-label={tx(lang, 'Текстийн хэмжээ', 'Text scale')}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateTextStyleDraft(selectedTextKey, {
                          scale: Math.min(1.8, Number((currentScale + 0.05).toFixed(2))),
                        })
                      }
                      className="p-0.5 text-[#C8CAD6] hover:text-[#FFFFFF] cursor-pointer"
                      aria-label="Increase size"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateTextStyleDraft(selectedTextKey, { scale: 1 })}
                      className="font-mono text-[10px] text-[#C8CAD6] hover:text-[#FFFFFF] w-9 text-right tabular-nums cursor-pointer"
                      title={tx(lang, '100% болгох', 'Reset to 100%')}
                    >
                      {Math.round(currentScale * 100)}%
                    </button>
                  </div>

                  {/* X / Y Position Nudge Pad */}
                  <div className="md:col-span-4 flex items-center justify-between gap-2 border border-white/15 bg-black/40 px-2.5 h-9">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#C8CAD6] tabular-nums">
                      <Crosshair className="w-3.5 h-3.5 text-[#FF4D5A]" />
                      <span>X:{offsetX}</span>
                      <span>Y:{offsetY}</span>
                    </span>
                    <div className="inline-flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={(e) => nudge(-1, 0, e)}
                        className="w-6 h-6 inline-flex items-center justify-center border border-white/15 hover:border-[#FF4D5A] text-[#E5E6F0] cursor-pointer"
                        aria-label="Nudge left"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => nudge(0, -1, e)}
                        className="w-6 h-6 inline-flex items-center justify-center border border-white/15 hover:border-[#FF4D5A] text-[#E5E6F0] cursor-pointer"
                        aria-label="Nudge up"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => nudge(0, 1, e)}
                        className="w-6 h-6 inline-flex items-center justify-center border border-white/15 hover:border-[#FF4D5A] text-[#E5E6F0] cursor-pointer"
                        aria-label="Nudge down"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => nudge(1, 0, e)}
                        className="w-6 h-6 inline-flex items-center justify-center border border-white/15 hover:border-[#FF4D5A] text-[#E5E6F0] cursor-pointer"
                        aria-label="Nudge right"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateTextOffsetDraft(selectedTextKey, 0, 0)}
                        title={tx(lang, 'Байрлал тэглэх', 'Reset offset')}
                        className="w-6 h-6 inline-flex items-center justify-center border border-white/15 hover:border-white text-[#9D9FAA] hover:text-[#FFFFFF] ml-0.5 cursor-pointer"
                        aria-label="Reset position"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="text-xs text-[#B6B8C6] flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rotate-45 bg-[#FF4D5A]" aria-hidden="true" />
                  {tx(
                    lang,
                    'Хуудас дээрх улаан тасархай хүрээтэй дурын бичвэр дээр дарж шууд засна уу, эсвэл доорх жагсаалтаас сонгоно уу:',
                    'Click any dashed-crimson text on the page to edit it live, or pick a field below:',
                  )}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {shortcuts.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        selectTextKey(item.key, {
                          label: item.label,
                          fallback: item.fallback,
                          multiline: item.multiline,
                        });
                        const el = document.querySelector(`[data-editable-key="${item.key}"]`);
                        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }}
                      className="px-2.5 py-1 border border-white/15 bg-white/[0.03] hover:border-[#FF4D5A] hover:bg-[#1A0B10] text-[11px] text-[#E5E6F0] transition-colors cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
