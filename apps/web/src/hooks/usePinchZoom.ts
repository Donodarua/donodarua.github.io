// Pinch, drag and double-tap zoom for the board, with plain pointer events and a CSS transform.
import {
  useCallback,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

export const MIN_SCALE = 1;
export const MAX_SCALE = 3;
const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_SCALE = 2.2;
/** Movement in px after which a touch counts as a drag, not a tap. */
const TAP_SLOP = 8;

export interface ZoomState {
  scale: number;
  x: number;
  y: number;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Keeps the zoomed content covering the viewport (no empty borders). */
function clampPan(z: ZoomState, size: Size): ZoomState {
  const scale = clamp(z.scale, MIN_SCALE, MAX_SCALE);
  return { scale, x: clamp(z.x, size.w - size.w * scale, 0), y: clamp(z.y, size.h - size.h * scale, 0) };
}

interface Size {
  w: number;
  h: number;
}

/** Zoom around a point (px, py) given in viewport coordinates. */
function zoomAt(z: ZoomState, scale: number, px: number, py: number, size: Size): ZoomState {
  const next = clamp(scale, MIN_SCALE, MAX_SCALE);
  const ratio = next / z.scale;
  return clampPan({ scale: next, x: px - (px - z.x) * ratio, y: py - (py - z.y) * ratio }, size);
}

export function usePinchZoom() {
  const [zoom, setZoom] = useState<ZoomState>({ scale: 1, x: 0, y: 0 });
  const box = useRef<HTMLDivElement | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; scale: number; moved: number; lastTap: number }>({
    dist: 0,
    scale: 1,
    moved: 0,
    lastTap: 0,
  });
  /** True right after a drag, so the click that follows does not open a space. */
  const suppressClick = useRef(false);

  const local = (e: { clientX: number; clientY: number }) => {
    const rect = box.current?.getBoundingClientRect();
    return { x: e.clientX - (rect?.left ?? 0), y: e.clientY - (rect?.top ?? 0), size: { w: rect?.width ?? 1, h: rect?.height ?? 1 } };
  };

  const onPointerDown = useCallback((e: ReactPointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gesture.current.moved = 0;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current.dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      setZoom((z) => {
        gesture.current.scale = z.scale;
        return z;
      });
    }
  }, []);

  const onPointerMove = useCallback((e: ReactPointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gesture.current.moved += Math.abs(dx) + Math.abs(dy);
    const { size } = local(e);

    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const mid = local({ clientX: (a!.x + b!.x) / 2, clientY: (a!.y + b!.y) / 2 });
      setZoom((z) => zoomAt(z, (gesture.current.scale * dist) / (gesture.current.dist || dist), mid.x, mid.y, size));
    } else {
      setZoom((z) => (z.scale > 1 ? clampPan({ ...z, x: z.x + dx, y: z.y + dy }, size) : z));
    }
  }, []);

  const onPointerUp = useCallback((e: ReactPointerEvent) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (g.moved > TAP_SLOP) {
      suppressClick.current = true;
      return;
    }
    if (pointers.current.size > 0 || e.pointerType === 'mouse') return;
    // Quick taps on the action buttons in the middle must not zoom the board.
    if (e.target instanceof Element && e.target.closest('[data-no-zoom]')) return;
    const now = Date.now();
    if (now - g.lastTap < DOUBLE_TAP_MS) {
      g.lastTap = 0;
      const p = local(e);
      setZoom((z) => (z.scale > 1 ? { scale: 1, x: 0, y: 0 } : zoomAt(z, DOUBLE_TAP_SCALE, p.x, p.y, p.size)));
    } else {
      g.lastTap = now;
    }
  }, []);

  const onClickCapture = useCallback((e: ReactMouseEvent) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      e.stopPropagation();
    }
  }, []);

  const step = useCallback((factor: number) => {
    const rect = box.current?.getBoundingClientRect();
    const size = { w: rect?.width ?? 1, h: rect?.height ?? 1 };
    setZoom((z) => zoomAt(z, z.scale * factor, size.w / 2, size.h / 2, size));
  }, []);

  const reset = useCallback(() => setZoom({ scale: 1, x: 0, y: 0 }), []);

  return {
    zoom,
    box,
    zoomIn: () => step(1.5),
    zoomOut: () => step(1 / 1.5),
    reset,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
      onClickCapture,
    },
  };
}
