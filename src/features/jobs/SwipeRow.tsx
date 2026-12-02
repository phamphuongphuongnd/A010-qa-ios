/**
 * S-07 row swipe: dragging left reveals one action (Complete / Delete); tapping it runs it.
 *
 * PanResponder + a native-driven Animated.Value instead of gesture-handler's ReanimatedSwipeable: that one registers
 * gestures and animated styles on the UI runtime for every row, half of a list's mount time on a Galaxy A13 (A006,
 * fact rn-perf-android-measure). The action is only rendered while the row is swiped / open, and the transform only
 * attached then. Same look and thresholds as before (104 dp action, friction 2, opens past 48 dp, no overshoot).
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';

const ACTION_W = 104;
/** Finger travel per pixel of row travel. */
const FRICTION = 2;
/** Released further than this → stays open. */
const THRESHOLD = 48;

export function SwipeRow({
  children,
  action,
  resetKey,
}: {
  children: ReactNode;
  /** The revealed button; gets `close` to snap the row shut before it runs. */
  action: (close: () => void) => ReactNode;
  /** Recycled list cells: a new key snaps the row shut so another job never shows up half-swiped. */
  resetKey: string | number;
}) {
  const [x] = useState(() => new Animated.Value(0));
  const [open, setOpen] = useState<{ key: string | number; on: boolean }>({ key: resetKey, on: false });
  const shown = open.key === resetKey && open.on;
  const rest = useRef(0);
  const live = useRef(resetKey);

  useEffect(() => {
    live.current = resetKey;
    x.stopAnimation();
    x.setValue(0);
    rest.current = 0;
  }, [resetKey, x]);

  // Created once; its handlers read the refs only when a gesture fires, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() => {
    const reveal = (on: boolean) => setOpen((o) => (o.key === live.current && o.on === on ? o : { key: live.current, on }));
    const clamp = (v: number) => Math.max(-ACTION_W, Math.min(0, v));
    const snapTo = (to: number) => {
      rest.current = to;
      Animated.spring(x, { toValue: to, useNativeDriver: true, bounciness: 0, speed: 22 }).start(({ finished }) => {
        if (finished && to === 0) reveal(false);
      });
    };
    return {
      snapTo,
      handlers: PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5 && (g.dx < 0 || rest.current < 0),
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => x.stopAnimation(),
        onPanResponderMove: (_, g) => {
          const v = clamp(rest.current + g.dx / FRICTION);
          reveal(v < 0);
          x.setValue(v);
        },
        onPanResponderRelease: (_, g) => snapTo(clamp(rest.current + g.dx / FRICTION) < -THRESHOLD ? -ACTION_W : 0),
        onPanResponderTerminate: () => snapTo(0),
      }).panHandlers,
    };
  });

  return (
    <View style={styles.wrap}>
      {shown ? <View style={styles.action}>{action(() => pan.snapTo(0))}</View> : null}
      <Animated.View style={shown ? { transform: [{ translateX: x }] } : undefined} {...pan.handlers}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden' },
  action: { position: 'absolute', top: 0, bottom: 0, right: 0, width: ACTION_W, flexDirection: 'row' },
});
