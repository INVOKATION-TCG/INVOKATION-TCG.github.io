import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { getMessages } from '../i18n/index.js';

interface HoldToConfirmButtonProps {
  onConfirm: () => void;
  holdMs?: number;
  className?: string;
  title?: string;
  ariaLabel?: string;
  disabled?: boolean;
  children: ComponentChildren;
}

export function HoldToConfirmButton({
  onConfirm,
  holdMs = 550,
  className = '',
  title,
  ariaLabel,
  disabled = false,
  children
}: HoldToConfirmButtonProps) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const rafRef = useRef<number | null>(null);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdingRef = useRef(false);
  const completedRef = useRef(false);
  const startTimeRef = useRef(0);

  const stopRaf = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopRaf();
      if (hintTimerRef.current !== null) {
        clearTimeout(hintTimerRef.current);
      }
    };
  }, []);

  const flashHoldHint = () => {
    if (hintTimerRef.current !== null) {
      clearTimeout(hintTimerRef.current);
    }
    setShowHint(true);
    hintTimerRef.current = setTimeout(() => {
      setShowHint(false);
      hintTimerRef.current = null;
    }, 1200);
  };

  const cancelHold = () => {
    const wasHoldingIncomplete = holdingRef.current && !completedRef.current;
    holdingRef.current = false;
    stopRaf();
    setHolding(false);
    setProgress(0);
    if (wasHoldingIncomplete) {
      flashHoldHint();
    }
  };

  const startHold = () => {
    if (disabled || holdingRef.current) return;
    holdingRef.current = true;
    completedRef.current = false;
    startTimeRef.current = performance.now();
    setShowHint(false);
    setHolding(true);
    setProgress(0.02);

    const tick = (now: number) => {
      if (!holdingRef.current) return;
      const ratio = Math.min(1, (now - startTimeRef.current) / holdMs);
      setProgress(ratio);
      if (ratio >= 1) {
        completedRef.current = true;
        holdingRef.current = false;
        stopRaf();
        setHolding(false);
        setProgress(0);
        onConfirm();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <button
      type="button"
      class={`hold-confirm-btn ${className} ${holding ? 'is-holding' : ''}`}
      title={title}
      aria-label={ariaLabel}
      disabled={disabled}
      onPointerDown={(e) => {
        if (disabled) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        startHold();
      }}
      onPointerUp={() => cancelHold()}
      onPointerCancel={() => cancelHold()}
      onLostPointerCapture={() => cancelHold()}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (!e.repeat && !holdingRef.current) {
            startHold();
          }
        }
      }}
      onKeyUp={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          cancelHold();
        }
      }}
      onBlur={() => cancelHold()}
    >
      <span class="hold-confirm-track" aria-hidden="true">
        <span class="hold-confirm-fill" style={{ transform: `scaleX(${progress})` }} />
      </span>
      <span class="hold-confirm-content">{children}</span>
      {showHint && (
        <span class="hold-quick-hint" role="status">
          {getMessages().holdToAdvanceHint}
        </span>
      )}
    </button>
  );
}
