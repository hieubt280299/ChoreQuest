import { useEffect, useRef, useState, type ReactNode } from 'react';
import { focusedByKeyboard } from '../ui/Tooltip';

/** Whether a skill's description shows its next level: while its upgrade button or its tier pips are hovered or tapped. */
export function useNextLevelPreview() {
  const [button, setButton] = useState(false);
  const [pips, setPips] = useState(false);
  return { showNext: button || pips, setButton, setPips };
}

/**
 * Around an upgrade button: `onShow(true)` while a mouse is over it, on keyboard focus, or after a tap (until a tap
 * elsewhere). It works around the button, so it also does with no skill point left, when the button itself is disabled.
 */
export function UpgradePreview({ onShow, children }: { onShow: (show: boolean) => void; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const away = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onShow(false);
    };
    document.addEventListener('pointerdown', away);
    return () => {
      document.removeEventListener('pointerdown', away);
      onShow(false);
    };
  }, [onShow]);
  return (
    <span
      ref={ref}
      className="inline-flex shrink-0"
      onPointerEnter={(event) => event.pointerType === 'mouse' && onShow(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && onShow(false)}
      // A finished tap, not the start of a scroll.
      onPointerUp={(event) => event.pointerType !== 'mouse' && onShow(true)}
      onFocus={(event) => focusedByKeyboard(event.target) && onShow(true)}
      onBlur={() => onShow(false)}
    >
      {children}
    </span>
  );
}
