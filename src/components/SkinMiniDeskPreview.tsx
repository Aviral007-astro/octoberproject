import React from 'react';
import { NotebookCustomization } from '../types';
import {
  getContrastGrade,
  getContrastRatio,
  validateCustomizationInput,
} from '../utils/notebookCustomizer';

interface SkinMiniDeskPreviewProps {
  customization: NotebookCustomization;
  title?: string;
  className?: string;
  compact?: boolean;
  showTelemetry?: boolean;
}

const GLOW_GRADIENTS: Record<string, string> = {
  'warm-lamp': 'radial-gradient(ellipse at 50% 0%, rgba(224,159,62,0.28), transparent 68%)',
  'cool-dusk': 'radial-gradient(ellipse at 50% 0%, rgba(102,138,212,0.28), transparent 68%)',
  'sage-mist': 'radial-gradient(ellipse at 50% 0%, rgba(143,185,150,0.28), transparent 68%)',
  'rose-quartz': 'radial-gradient(ellipse at 50% 0%, rgba(223,154,166,0.28), transparent 68%)',
};

export const SkinMiniDeskPreview: React.FC<SkinMiniDeskPreviewProps> = ({
  customization,
  title = 'Chapter One',
  className = '',
  compact = false,
  showTelemetry = false,
}) => {
  const validated = validateCustomizationInput(customization);
  const cfg = validated.ok ? validated.config : customization;

  const useCustom = cfg.customColors.enabled;
  const canvasBg = useCustom ? cfg.customColors.canvasHex : '#1C1C1E';
  const surfaceBg = useCustom ? cfg.customColors.surfaceHex : '#141416';
  const paperBg = useCustom ? cfg.customColors.paperHex || surfaceBg : '#1F1F22';
  const textHex = useCustom ? cfg.customColors.textHex : '#F2F0EB';
  const accentHex = useCustom ? cfg.customColors.accentHex : '#D4A359';

  const contrastTargetBg = cfg.layoutMode === 'stream' ? canvasBg : paperBg;
  const contrastRatio = getContrastRatio(textHex, contrastTargetBg);
  const contrastGrade = getContrastGrade(contrastRatio);

  const radiusClass =
    cfg.cornerStyle === 'sharp'
      ? 'rounded-[3px]'
      : cfg.cornerStyle === 'pill'
      ? 'rounded-[6px]'
      : 'rounded-md';

  const headingFontClass =
    cfg.headingFont === 'engraved'
      ? 'font-engraved tracking-wide'
      : cfg.headingFont === 'typewriter'
      ? 'font-mono-nums uppercase tracking-wider'
      : cfg.headingFont === 'sans'
      ? 'font-ui font-semibold tracking-tight'
      : 'font-editorial';

  const bodyFontClass =
    cfg.typography === 'typewriter'
      ? 'font-mono-nums'
      : cfg.typography === 'sans'
      ? 'font-ui'
      : 'font-editorial';

  const measureWidth =
    cfg.measureWidth === 'narrow'
      ? 'w-[60%]'
      : cfg.measureWidth === 'wide'
      ? 'w-[88%]'
      : 'w-[74%]';

  const patternStyle: React.CSSProperties =
    cfg.surfacePattern === 'dots'
      ? {
          backgroundImage: `radial-gradient(circle, ${textHex}28 1px, transparent 1px)`,
          backgroundSize: '10px 10px',
        }
      : cfg.surfacePattern === 'ruled'
      ? {
          backgroundImage: `linear-gradient(to bottom, transparent 11px, ${textHex}1c 12px)`,
          backgroundSize: '100% 12px',
        }
      : cfg.surfacePattern === 'grid'
      ? {
          backgroundImage: `linear-gradient(to right, ${textHex}18 1px, transparent 1px), linear-gradient(to bottom, ${textHex}18 1px, transparent 1px)`,
          backgroundSize: '12px 12px',
        }
      : cfg.surfacePattern === 'crosshatch'
      ? {
          backgroundImage: `repeating-linear-gradient(45deg, ${textHex}18 0px, ${textHex}18 1px, transparent 1px, transparent 8px), repeating-linear-gradient(-45deg, ${textHex}14 0px, ${textHex}14 1px, transparent 1px, transparent 8px)`,
        }
      : cfg.surfacePattern === 'grain'
      ? {
          backgroundImage: `radial-gradient(circle at 20% 25%, ${accentHex}20, transparent 52%), radial-gradient(circle, ${textHex}18 0.65px, transparent 0.65px)`,
          backgroundSize: '100% 100%, 7px 7px',
        }
      : {};

  const elevationShadow =
    cfg.paperElevation === 'lifted'
      ? '0 10px 26px rgba(0,0,0,0.34)'
      : cfg.paperElevation === 'flat'
      ? 'none'
      : '0 4px 12px rgba(0,0,0,0.18)';

  const paperSurfaceStyle: React.CSSProperties =
    cfg.layoutMode === 'sheet'
      ? {
          backgroundColor: paperBg,
          border: `1px solid ${textHex}24`,
          boxShadow: elevationShadow,
        }
      : cfg.layoutMode === 'folio'
      ? {
          backgroundColor: paperBg,
          boxShadow: cfg.paperElevation === 'flat' ? 'none' : '0 10px 24px rgba(0,0,0,0.30)',
          border: `1px solid ${textHex}20`,
        }
      : {
          backgroundColor: 'transparent',
        };

  const glowBg = cfg.backgroundGlow ? GLOW_GRADIENTS[cfg.backgroundGlow] : undefined;

  return (
    <div
      style={{ backgroundColor: canvasBg, color: textHex }}
      className={`relative ${compact ? 'h-36' : 'h-48'} w-full overflow-hidden rounded-[6px] border border-[var(--border-hairline)] flex ${
        cfg.sidebarPosition === 'right' ? 'flex-row-reverse' : 'flex-row'
      } ${className}`}
    >
      {/* Mini Protected Sidebar */}
      <div
        style={{ backgroundColor: surfaceBg, borderColor: `${textHex}1a` }}
        className={`w-12 shrink-0 h-full p-2 flex flex-col justify-between ${
          cfg.sidebarPosition === 'right' ? 'border-l' : 'border-r'
        }`}
      >
        <div className="space-y-1.5">
          <div
            style={{ backgroundColor: accentHex }}
            className="w-4 h-4 rounded-sm opacity-90"
          />
          <div className="space-y-1 pt-1">
            <div style={{ backgroundColor: `${textHex}5c` }} className="h-1 w-full rounded-full" />
            <div style={{ backgroundColor: `${textHex}2e` }} className="h-1 w-4/5 rounded-full" />
            <div style={{ backgroundColor: `${textHex}2e` }} className="h-1 w-3/5 rounded-full" />
          </div>
        </div>

        {/* Swatch dots */}
        <div className="flex flex-col gap-1 items-start">
          <div className="flex items-center gap-0.5">
            <span
              style={{ backgroundColor: canvasBg, borderColor: `${textHex}35` }}
              className="w-2 h-2 rounded-full border"
            />
            <span
              style={{ backgroundColor: paperBg, borderColor: `${textHex}35` }}
              className="w-2 h-2 rounded-full border"
            />
            <span
              style={{ backgroundColor: accentHex }}
              className="w-2 h-2 rounded-full"
            />
          </div>
        </div>
      </div>

      {/* Mini Customizable Canvas */}
      <div
        style={patternStyle}
        className="flex-1 h-full relative flex flex-col items-center justify-between p-2.5 overflow-hidden"
      >
        {glowBg && (
          <div
            style={{ background: glowBg }}
            className="pointer-events-none absolute inset-0"
          />
        )}

        {/* Top Docked Toolbar */}
        {cfg.toolbarDock === 'top' && (
          <div
            style={{ backgroundColor: surfaceBg, borderColor: `${textHex}1e` }}
            className={`relative z-10 px-2 py-1 border flex items-center gap-1.5 ${radiusClass}`}
          >
            <span style={{ backgroundColor: accentHex }} className="w-2 h-2 rounded-full" />
            <span style={{ backgroundColor: `${textHex}45` }} className="w-6 h-1 rounded-full" />
            <span style={{ backgroundColor: `${textHex}30` }} className="w-4 h-1 rounded-full" />
          </div>
        )}

        {/* Writing Measure Surface */}
        <div
          style={paperSurfaceStyle}
          className={`relative z-10 ${measureWidth} flex-1 my-1 px-3 py-2 flex flex-col justify-center gap-1.5 ${radiusClass}`}
        >
          <div
            style={{ color: accentHex }}
            className={`text-[11px] font-medium truncate ${headingFontClass}`}
          >
            {title}
          </div>

          <div className={`space-y-1 text-[9px] leading-snug ${bodyFontClass}`}>
            <div className="flex items-start gap-1">
              {cfg.dropCaps && (
                <span
                  style={{ color: accentHex }}
                  className={`text-[16px] leading-[0.82] font-medium ${headingFontClass}`}
                >
                  T
                </span>
              )}
              <div className="flex-1 space-y-1 pt-0.5">
                <div style={{ backgroundColor: `${textHex}66` }} className="h-1 w-full rounded-full" />
                <div style={{ backgroundColor: `${textHex}48` }} className="h-1 w-11/12 rounded-full" />
              </div>
            </div>
            <div
              className={cfg.paragraphIndent ? 'pl-2.5 space-y-1' : 'space-y-1'}
            >
              <div style={{ backgroundColor: `${textHex}3e` }} className="h-1 w-5/6 rounded-full" />
              <div style={{ backgroundColor: `${textHex}2c` }} className="h-1 w-9/12 rounded-full" />
            </div>
          </div>
        </div>

        {/* Bottom Docked Toolbar */}
        {cfg.toolbarDock === 'bottom' && (
          <div
            style={{ backgroundColor: surfaceBg, borderColor: `${textHex}1e` }}
            className={`relative z-10 px-2.5 py-1 border flex items-center gap-1.5 ${radiusClass}`}
          >
            <span style={{ backgroundColor: accentHex }} className="w-2 h-2 rounded-full" />
            <span style={{ backgroundColor: `${textHex}45` }} className="w-7 h-1 rounded-full" />
            <span style={{ backgroundColor: `${textHex}30` }} className="w-5 h-1 rounded-full" />
          </div>
        )}

        {/* Minimal dock subtle cue */}
        {cfg.toolbarDock === 'minimal' && (
          <div
            style={{ backgroundColor: `${textHex}30` }}
            className="relative z-10 h-0.5 w-8 rounded-full opacity-60"
          />
        )}

        {showTelemetry && (
          <div
            style={{
              backgroundColor: `${surfaceBg}dd`,
              borderColor: `${textHex}22`,
              color: textHex,
            }}
            className="absolute top-2 right-2 z-20 px-1.5 py-0.5 rounded border text-[9px] font-mono-nums flex items-center gap-1"
          >
            <span>{contrastRatio.toFixed(1)}:1</span>
            <span style={{ color: contrastGrade.passes ? accentHex : '#ef4444' }}>
              {contrastGrade.label}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
