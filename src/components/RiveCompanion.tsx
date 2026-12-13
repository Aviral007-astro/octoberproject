import React, { useEffect, useRef, useState } from 'react';
import { Alignment, Fit, Layout, RuntimeLoader, useRive } from '@rive-app/react-canvas';

const RIVE_ASSET_URL = '/assets/rive/owly-moods.riv';
const RIVE_WASM_URL = '/assets/rive/rive.wasm';

RuntimeLoader.setWasmUrl(RIVE_WASM_URL);

export interface RiveCompanionProps {
  variant?: 'island-loader';
  label?: string;
}

const RiveOwlCanvas: React.FC<{ onLoadError: () => void }> = ({ onLoadError }) => {
  const { RiveComponent, rive } = useRive({
    src: RIVE_ASSET_URL,
    autoplay: true,
    layout: new Layout({
      fit: Fit.Contain,
      alignment: Alignment.Center,
    }),
    onLoadError: () => {
      onLoadError();
    },
  });

  const startedRef = useRef(false);

  useEffect(() => {
    if (!rive || startedRef.current) return;
    startedRef.current = true;
    try {
      rive.play('Idle');
    } catch {
      // autoplay fallback
    }
  }, [rive]);

  return (
    <RiveComponent
      className="w-full h-full pointer-events-none select-none"
      aria-hidden="true"
    />
  );
};

/**
 * Minimal loading indicator used exclusively while October Island initializes.
 */
export const RiveCompanion: React.FC<RiveCompanionProps> = ({
  label = 'Loading Island...',
}) => {
  const [riveFailed, setRiveFailed] = useState(false);

  return (
    <div
      data-rive-companion="island-loader"
      className="flex flex-col items-center justify-center text-center gap-3 select-none"
    >
      {!riveFailed && (
        <div className="w-[72px] h-[72px]">
          <RiveOwlCanvas onLoadError={() => setRiveFailed(true)} />
        </div>
      )}
      <p className="text-sm text-[var(--text-secondary)]">{label}</p>
    </div>
  );
};
