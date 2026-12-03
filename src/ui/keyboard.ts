/**
 * Keyboard room for the bottom `Sheet` and `SheetFrame` (A008 B-72d, B-48). `KeyboardAvoidingView` (behavior "height") inside the sheet's Modal
 * squeezed the sheet on a landscape tablet until its scroll area had no height left: the banner and "Type it again"
 * of S-22 "Set a backup password" were drawn 0 high. Here:
 * - the overlap is measured in window coordinates and re-measured when the sheet's root changes size, so a window the
 *   system already shrank above the keyboard is not shrunk a second time; the keyboard top is the higher of the two
 *   values Android reports (Samsung edge-to-edge reports `screenY` wrong — same rule as S-15's SheetFrame, B-48);
 * - with the keyboard up the navigation-bar inset is not padded (the keyboard covers it);
 * - when what is left is too short for title + fields + footer, the footer scrolls with the fields (`compact`) so the
 *   fields always keep their height.
 */
import { useCallback, useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { Dimensions, Keyboard, Platform, ScrollView, TextInput, View, type KeyboardMetrics } from 'react-native';

type ViewRef = ComponentRef<typeof View>;

/** Pixels of `frame` (window coordinates) hidden by the keyboard. */
export function keyboardOverlap(frame: { y: number; height: number }, keyboard: { screenY: number; height: number }, screenHeight: number): number {
  const top = Math.min(keyboard.screenY, screenHeight - keyboard.height);
  return Math.max(0, Math.round(frame.y + frame.height - top));
}

/** Below this much room (dp, under the status bar and above the keyboard) the sheet's footer scrolls with its body. */
export const SHEET_COMPACT_ROOM = 440;

export interface SheetRoom {
  /** Space between the sheet's bottom edge and the window's bottom (the keyboard). */
  keyboardSpace: number;
  maxHeight: number;
  paddingBottom: number;
  compact: boolean;
}

/** Height budget of a bottom sheet in a full-screen Modal of `windowHeight`, `overlap` px of it under the keyboard. */
export function sheetRoom(windowHeight: number, overlap: number, insets: { top: number; bottom: number }): SheetRoom {
  if (overlap <= 0) {
    return { keyboardSpace: 0, maxHeight: Math.round(windowHeight * 0.92), paddingBottom: Math.max(insets.bottom, 8) + 20, compact: false };
  }
  const room = Math.max(0, windowHeight - overlap - insets.top - 8);
  return { keyboardSpace: overlap, maxHeight: room, paddingBottom: 12, compact: room < SHEET_COMPACT_ROOM };
}

/** Keyboard overlap of the view behind `ref` (call `onLayout` from that view's onLayout). */
export function useKeyboardOverlap(ref: RefObject<ViewRef | null>): { overlap: number; onLayout: () => void } {
  const [overlap, setOverlap] = useState(0);
  const keyboard = useRef<KeyboardMetrics | null>(null);
  const measure = useCallback(() => {
    const kb = keyboard.current;
    if (!kb) return setOverlap(0);
    ref.current?.measureInWindow((_x: number, y: number, _w: number, height: number) =>
      setOverlap(keyboardOverlap({ y, height }, kb, Dimensions.get('screen').height)),
    );
  }, [ref]);
  useEffect(() => {
    // Already up when the sheet opens (a field of the screen behind had focus).
    if (Keyboard.isVisible?.()) {
      keyboard.current = Keyboard.metrics?.() ?? null;
      measure();
    }
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      keyboard.current = e.endCoordinates;
      measure();
    });
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      keyboard.current = null;
      setOverlap(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [measure]);
  return { overlap, onLayout: measure };
}

/**
 * Tallest a route presented as a native `formSheet` with `fitToContents` may grow (A008 B-48: a taller form pushed its
 * Save button off screen): the window under the status bar, minus a margin so the native sheet never clips it.
 */
export function formSheetMaxHeight(windowHeight: number, insets: { top: number; bottom: number }, os: string): number {
  const margin = os === 'ios' ? insets.bottom + 24 : 12;
  return Math.max(240, Math.round(windowHeight - insets.top - margin));
}

// ---------------------------------------------------------------- Focused field above the keyboard (iOS QA B4)

interface Box {
  y: number;
  height: number;
}

/**
 * Scroll offset that brings the focused field (window coordinates) inside the part of the scroll view above the
 * keyboard, `margin` from its edges; null when it is already there. `toEnd`: then as far down as the field's top allows
 * — a compact bottom sheet keeps its footer (the primary button) in the scroll body, so this shows it too.
 */
export function revealOffset(p: {
  offset: number;
  view: Box;
  contentHeight: number;
  field: Box;
  keyboardTop: number;
  margin?: number;
  toEnd?: boolean;
}): number | null {
  const margin = p.margin ?? 16;
  const top = p.view.y + margin;
  const bottom = Math.min(p.view.y + p.view.height, p.keyboardTop) - margin;
  let delta = 0;
  if (p.field.y + p.field.height > bottom) delta = p.field.y + p.field.height - bottom;
  if (p.field.y - delta < top) delta = p.field.y - top; // taller than the room: keep its top in view
  if (p.toEnd) delta = Math.max(delta, p.field.y - top);
  const max = Math.max(0, p.contentHeight - p.view.height);
  const target = Math.round(Math.min(max, Math.max(0, p.offset + delta)));
  return Math.abs(target - p.offset) < 1 ? null : target;
}

type Measurable = { measureInWindow(cb: (x: number, y: number, w: number, h: number) => void): void };
const boxOf = (v: Measurable) => new Promise<Box>((ok) => v.measureInWindow((_x, y, _w, height) => ok({ y, height })));

/**
 * iOS: when the keyboard shows — iOS sends it again on every move to another field — scroll `ref` so the focused field
 * sits above the keyboard (S-18a CEUs, S-22 password sheet). Fields of another scroll view (a sheet over this screen)
 * are left alone. Android keeps its own behaviour (the window resizes).
 */
export function useRevealFocused(ref: RefObject<ComponentRef<typeof ScrollView> | null>, toEnd = false): void {
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const sub = Keyboard.addListener('keyboardDidShow', (e) => {
      requestAnimationFrame(async () => {
        const sv = ref.current;
        const input = TextInput.State.currentlyFocusedInput() as ViewRef | null;
        const inner = sv?.getInnerViewRef() as ViewRef | null;
        if (!sv || !input || !inner) return;
        const inside = await new Promise<boolean>((ok) => input.measureLayout(inner, () => ok(true), () => ok(false)));
        if (!inside) return;
        const [view, content, field] = await Promise.all([boxOf(sv), boxOf(inner), boxOf(input)]);
        const kb = e.endCoordinates;
        const keyboardTop = Math.min(kb.screenY, Dimensions.get('screen').height - kb.height);
        const y = revealOffset({ offset: view.y - content.y, view, contentHeight: content.height, field, keyboardTop, toEnd });
        if (y != null) ref.current?.scrollTo({ y, animated: true });
      });
    });
    return () => sub.remove();
  }, [ref, toEnd]);
}
