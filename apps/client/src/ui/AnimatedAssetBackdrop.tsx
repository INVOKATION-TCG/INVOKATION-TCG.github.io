import { useEffect, useRef, useState } from 'preact/hooks';
import {
  getAnimationManifestForAsset,
  loadHtmlAnimationSheets,
  resolveAnimationFrameSlice,
  type AnimationManifest
} from '../arena/animations.js';

interface AnimatedAssetBackdropProps {
  staticSrc: string;
  targetAsset: string;
  className: string;
  enabled: boolean;
  onToggleEnabled?: () => void;
  pauseLabel?: string;
  playLabel?: string;
  showPauseButton?: boolean;
  fetchPriority?: 'high' | 'low' | 'auto';
}

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Renders the static WebP immediately for fast LCP & zero CLS, then lazily loads and plays
 * the FFmpeg-packed WebP spritesheet loop on a composited <canvas> when an animation manifest
 * exists for `targetAsset` and reduced-motion / pause preferences allow motion.
 */
export function AnimatedAssetBackdrop({
  staticSrc,
  targetAsset,
  className,
  enabled,
  onToggleEnabled,
  pauseLabel,
  playLabel,
  showPauseButton = false,
  fetchPriority = 'auto'
}: AnimatedAssetBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [reducedMotion, setReducedMotion] = useState<boolean>(getInitialReducedMotion);
  const [hasAnimation, setHasAnimation] = useState(false);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    setReducedMotion(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const shouldAnimate = enabled && !reducedMotion;

  useEffect(() => {
    let cancelled = false;
    let rafId: number | null = null;
    let manifestRef: AnimationManifest | null = null;
    let sheetsRef: HTMLImageElement[] | null = null;
    let lastDrawnTick = -1;
    let startTimeMs = 0;

    setIsReady(false);

    const drawTick = (tickIndex: number) => {
      const canvas = canvasRef.current;
      const manifest = manifestRef;
      const sheets = sheetsRef;
      if (!canvas || !manifest || !sheets) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const slice = resolveAnimationFrameSlice(manifest, tickIndex);
      const sheet = sheets[slice.sheetIndex];
      if (!sheet) return;
      ctx.drawImage(
        sheet,
        slice.sx,
        slice.sy,
        slice.sw,
        slice.sh,
        0,
        0,
        manifest.frameWidth,
        manifest.frameHeight
      );
    };

    const tickLoop = (nowMs: number) => {
      if (cancelled) return;
      if (typeof document !== 'undefined' && document.hidden) {
        rafId = null;
        return;
      }
      if (manifestRef) {
        if (startTimeMs === 0) startTimeMs = nowMs;
        const elapsedSec = (nowMs - startTimeMs) / 1000;
        const tickIndex = Math.floor(elapsedSec * manifestRef.fps);
        if (tickIndex !== lastDrawnTick) {
          lastDrawnTick = tickIndex;
          drawTick(tickIndex);
        }
      }
      rafId = window.requestAnimationFrame(tickLoop);
    };

    const handleVisibilityChange = () => {
      if (cancelled || !shouldAnimate || !manifestRef || !sheetsRef) return;
      if (!document.hidden && rafId === null) {
        startTimeMs = 0;
        rafId = window.requestAnimationFrame(tickLoop);
      }
    };

    void getAnimationManifestForAsset(targetAsset).then(async (manifest) => {
      if (cancelled) return;
      if (!manifest || manifest.frameCount <= 0 || manifest.sheets.length === 0) {
        setHasAnimation(false);
        return;
      }
      setHasAnimation(true);
      if (!shouldAnimate) return;

      const sheets = await loadHtmlAnimationSheets(manifest);
      if (cancelled || !sheets || sheets.length === 0) return;

      manifestRef = manifest;
      sheetsRef = sheets;

      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = manifest.frameWidth;
        canvas.height = manifest.frameHeight;
        drawTick(0);
        lastDrawnTick = 0;
      }
      setIsReady(true);

      document.addEventListener('visibilitychange', handleVisibilityChange);
      if (!document.hidden) {
        rafId = window.requestAnimationFrame(tickLoop);
      }
    });

    return () => {
      cancelled = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [targetAsset, shouldAnimate]);

  const toggleLabel = enabled
    ? (pauseLabel ?? 'Pause background animation')
    : (playLabel ?? 'Play background animation');

  return (
    <>
      <img
        src={staticSrc}
        alt=""
        class={`${className} animated-backdrop-static ${shouldAnimate && isReady ? 'is-superseded' : ''}`}
        aria-hidden="true"
        {...(fetchPriority !== 'auto'
          ? ({ fetchpriority: fetchPriority } as Record<string, unknown>)
          : {})}
      />
      {shouldAnimate && hasAnimation && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          class={`${className} animated-backdrop-canvas ${isReady ? 'is-ready' : ''}`}
        />
      )}
      {showPauseButton && hasAnimation && !reducedMotion && onToggleEnabled && (
        <button
          type="button"
          class="ghost-btn backdrop-motion-toggle"
          aria-label={toggleLabel}
          title={toggleLabel}
          onClick={onToggleEnabled}
        >
          <span aria-hidden="true">{enabled ? '⏸' : '▶'}</span>
        </button>
      )}
    </>
  );
}
