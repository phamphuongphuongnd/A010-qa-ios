import { size } from '@/theme/tokens';

/**
 * Smallest touch AND accessibility frame for anything pressable (48 dp, token size-touch). A008 B-75: reach it with the
 * pressable's own size — a smaller look sits inside the 48 frame. hitSlop widens touches but not the frame TalkBack /
 * Switch Access use.
 */
export const TOUCH_MIN: number = size.touch;

/** NavBar side width with a centred title: as wide as the wider of the back button and the measured right actions. */
export function navBarSideWidth(back: boolean, rightWidth: number): number {
  return Math.max(back ? TOUCH_MIN : 0, Math.ceil(rightWidth));
}
