/** The close button's side in window pixels, and the least a finger gets on a phone screen. */
const CLOSE_PX = 20;
const MIN_TAP_PX = 40;

/** 20 on a desktop; on a phone at least 40 on screen, however small the window is scaled. */
export function closeButtonSize(scale: number, mobile: boolean): number {
  return mobile ? Math.max(CLOSE_PX, Math.ceil(MIN_TAP_PX / scale)) : CLOSE_PX;
}
