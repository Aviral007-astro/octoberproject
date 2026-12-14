export interface TypewriterScrollInput {
  currentScrollTop: number;
  activeRectTop: number;
  activeRectHeight: number;
  containerRectTop: number;
  containerHeight: number;
  targetRatio?: number;
  deadzonePx?: number;
}

/**
 * Computes the scrollTop offset that gently centers the active caret or
 * paragraph around ~44% of the writing viewport height (Typewriter Scroll).
 * Returns null if the active line is already comfortably inside the deadzone.
 */
export function computeTypewriterScrollTop(input: TypewriterScrollInput): number | null {
  const {
    currentScrollTop,
    activeRectTop,
    activeRectHeight,
    containerRectTop,
    containerHeight,
    targetRatio = 0.44,
    deadzonePx = 28,
  } = input;

  if (
    !Number.isFinite(currentScrollTop) ||
    !Number.isFinite(activeRectTop) ||
    !Number.isFinite(containerRectTop) ||
    !Number.isFinite(containerHeight) ||
    containerHeight <= 0
  ) {
    return null;
  }

  const clampedRatio = Math.max(0.25, Math.min(0.65, targetRatio));
  const safeHeight = Number.isFinite(activeRectHeight) && activeRectHeight > 0 ? activeRectHeight : 28;
  const activeMidY = activeRectTop - containerRectTop + safeHeight / 2;
  const targetY = containerHeight * clampedRatio;
  const delta = activeMidY - targetY;

  if (Math.abs(delta) <= Math.max(0, deadzonePx)) {
    return null;
  }

  return Math.max(0, Math.round(currentScrollTop + delta));
}
