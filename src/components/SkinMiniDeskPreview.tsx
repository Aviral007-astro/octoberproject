import React from 'react';
import { NotebookCustomization } from '../types';
import { validateCustomizationInput } from '../utils/notebookCustomizer';

interface SkinMiniDeskPreviewProps {
  customization: NotebookCustomization;
  title?: string;
  className?: string;
}

export const SkinMiniDeskPreview: React.FC<SkinMiniDeskPreviewProps> = ({
  customization,
  title = 'Chapter One',
  className = '',
}) => {
  const validated = validateCustomizationInput(customization);
  const cfg = validated.ok ? validated.config : customization;

  const useCustom = cfg.customColors.enabled;
  const canvasBg = useCustom ? cfg.customColors.canvasHex : '#1C1C1E';
  const surfaceBg = useCustom ? cfg.customColors.surfaceHex : '#141416';
  const textHex = useCustom ? cfg.customColors.textHex : '#F2F0EB';
  const accentHex = useCustom ? cfg.customColors.accentHex : '#D4A359';

  const radiusClass =
    cfg.cornerStyle === 'sharp'
      ? 'rounded-[3px]'
      : cfg.cornerStyle === 'pill'
      ? 'rounded-xl'
      : 'rounded-md';

  const fontClass =
    cfg.typography === 'typewriter'
      ? 'font-mono-nums'
      : cfg.typography === 'sans'
      ? 'font-ui'
      : 'font-editorial';

  const measureWidth =
    cfg.measureWidth === 'narrow'
      ? 'w-[58%]'
      : cfg.measureWidth === 'wide'
      ? 'w-[86%]'
      : 'w-[72%]';

  const patternStyle: React.CSSProperties =
    cfg.surfacePattern === 'dots'
      ? {
          backgroundImage: `radial-gradient(circle, ${textHex}24 1px, transparent 1px)`,
          backgroundSize: '10px 10px',
        }
      : cfg.surfacePattern === 'ruled'
      ? {
          backgroundImage: `linear-gradient(to bottom, transparent 11px, ${textHex}18 12px)`,
          backgroundSize: '100% 12px',
        }
      : cfg.surfacePattern === 'grain'
      ? {
          backgroundImage: `radial-gradient(circle at 20% 25%, ${accentHex}18, transparent 50%), radial-gradient(circle, ${textHex}16 0.6px, transparent 0.6px)`,
          backgroundSize: '100% 100%, 8px 8px',
        }
      : {};

  const paperSurfaceStyle: React.CSSProperties =
    cfg.layoutMode === 'sheet'
      ? {
          backgroundColor: surfaceBg,
          border: `1px solid ${textHex}22`,
        }
      : cfg.layoutMode === 'folio'
      ? {
          backgroundColor: surfaceBg,
          boxShadow: '0 6px 18px rgba(0,0,0,0.22)',
          border: `1px solid ${textHex}16`,
        }
      : {
          backgroundColor: 'transparent',
        };

  return (
    <div
      style={{ backgroundColor: canvasBg, color: textHex }}
      className={`relative h-44 w-full overflow-hidden rounded-xl border border-[var(--border-hairline)] flex ${
        cfg.sidebarPosition === 'right' ? 'flex-row-reverse' : 'flex-row'
      } ${className}`}
    >
      {/* Mini Protected Sidebar */}
      <div
        style={{ backgroundColor: surfaceBg, borderColor: `${textHex}18` }}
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
            <div style={{ backgroundColor: `${textHex}55` }} className="h-1 w-full rounded-full" />
            <div style={{ backgroundColor: `${textHex}28` }} className="h-1 w-4/5 rounded-full" />
            <div style={{ backgroundColor: `${textHex}28` }} className="h-1 w-3/5 rounded-full" />
          </div>
        </div>
        <div style={{ backgroundColor: `${textHex}25` }} className="h-1.5 w-6 rounded-full" />
      </div>

      {/* Mini Customizable Canvas */}
      <div
        style={patternStyle}
        className="flex-1 h-full relative flex flex-col items-center justify-between p-2.5 overflow-hidden"
      >
        {/* Top Docked Toolbar */}
        {cfg.toolbarDock === 'top' && (
          <div
            style={{ backgroundColor: surfaceBg, borderColor: `${textHex}1c` }}
            className={`px-2 py-1 border flex items-center gap-1.5 ${radiusClass}`}
          >
            <span style={{ backgroundColor: accentHex }} className="w-2 h-2 rounded-full" />
            <span style={{ backgroundColor: `${textHex}45` }} className="w-6 h-1 rounded-full" />
            <span style={{ backgroundColor: `${textHex}30` }} className="w-4 h-1 rounded-full" />
          </div>
        )}

        {/* Writing Measure Surface */}
        <div
          style={paperSurfaceStyle}
          className={`${measureWidth} flex-1 my-1.5 px-3 py-2 flex flex-col justify-center gap-1.5 ${radiusClass}`}
        >
          <div
            style={{ color: accentHex }}
            className={`text-[11px] font-semibold truncate ${fontClass}`}
          >
            {title}
          </div>
          <div className="space-y-1">
            <div style={{ backgroundColor: `${textHex}66` }} className="h-1 w-full rounded-full" />
            <div style={{ backgroundColor: `${textHex}45` }} className="h-1 w-11/12 rounded-full" />
            <div style={{ backgroundColor: `${textHex}38` }} className="h-1 w-4/5 rounded-full" />
            <div style={{ backgroundColor: `${textHex}2a` }} className="h-1 w-9/12 rounded-full" />
          </div>
        </div>

        {/* Bottom Docked Toolbar */}
        {cfg.toolbarDock === 'bottom' && (
          <div
            style={{ backgroundColor: surfaceBg, borderColor: `${textHex}1c` }}
            className={`px-2.5 py-1 border flex items-center gap-1.5 ${radiusClass}`}
          >
            <span style={{ backgroundColor: accentHex }} className="w-2 h-2 rounded-full" />
            <span style={{ backgroundColor: `${textHex}45` }} className="w-7 h-1 rounded-full" />
            <span style={{ backgroundColor: `${textHex}30` }} className="w-5 h-1 rounded-full" />
          </div>
        )}
      </div>
    </div>
  );
};
