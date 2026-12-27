import { type ComponentRef, createRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, Keyboard, Platform, StatusBar, ScrollView, Text, TextInput, type NativeScrollEvent, type NativeSyntheticEvent, type KeyboardEvent } from 'react-native';

const clearance = 24;

// Measure in window coordinates: Android may already have resized the viewport.
export function useKeyboardForm(count: number) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const fields = useMemo(() => Array.from({ length: count }, () => ({
    input: createRef<ComponentRef<typeof TextInput>>(), label: createRef<ComponentRef<typeof Text>>(),
  })), [count]);
  const offset = useRef(0);
  const frame = useRef<number | undefined>(undefined);
  const [keyboardTop, setKeyboardTop] = useState(Keyboard.metrics()?.screenY);
  const [overlap, setOverlap] = useState(0);
  const open = keyboardTop !== undefined;

  const reveal = useCallback(() => {
    if (keyboardTop === undefined) return;
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      scroll.current?.getNativeScrollRef()?.measureInWindow((_, top, width, height) => {
        if (!width || !height) return;
        // Android reports screenY from the display origin, while measureInWindow
        // starts at the visible window below the status bar.
        const origin = Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0;
        const bottom = Math.min(top + height, keyboardTop - origin);
        setOverlap(Math.max(0, top + height - bottom));
        const field = fields.find(f => f.input.current?.isFocused());
        const input = field?.input.current;
        if (!input) return;
        input.measureInWindow((_x, y, _w, h) => {
          const adjust = (labelY: number) => {
            if (!input.isFocused() || !h) return;
            const below = y + h + clearance - bottom;
            const above = labelY - top;
            // If space is tight, prioritize the text being edited.
            const delta = below > 0 ? below : Math.max(below, Math.min(above, 0));
            if (Math.abs(delta) > 0.5) {
              scroll.current?.scrollTo({ y: Math.max(0, offset.current + delta), animated: false });
            }
          };
          const label = field?.label.current;
          if (label) label.measureInWindow((_left, labelY) => adjust(labelY));
          else adjust(y);
        });
      });
    });
  }, [fields, keyboardTop]);

  useEffect(() => {
    const hide = () => { setKeyboardTop(undefined); setOverlap(0); };
    const show = ({ endCoordinates }: KeyboardEvent) => {
      if (endCoordinates.height <= 0 || endCoordinates.screenY >= Dimensions.get('screen').height) hide();
      else setKeyboardTop(endCoordinates.screenY);
    };
    const shown = Keyboard.addListener('keyboardDidShow', show);
    const hidden = Keyboard.addListener('keyboardDidHide', hide);
    const resized = Platform.OS === 'ios' ? Keyboard.addListener('keyboardDidChangeFrame', show) : null;
    return () => { shown.remove(); hidden.remove(); resized?.remove(); };
  }, []);

  useEffect(() => {
    reveal();
    return () => { if (frame.current !== undefined) cancelAnimationFrame(frame.current); };
  }, [reveal, overlap]);

  function input(index: number, onFocus?: () => void) {
    const next = fields[index + 1];
    return {
      ref: fields[index].input,
      returnKeyType: next ? 'next' as const : 'done' as const,
      submitBehavior: next ? 'submit' as const : 'blurAndSubmit' as const,
      onSubmitEditing: () => next ? next.input.current?.focus() : Keyboard.dismiss(),
      onFocus: () => { onFocus?.(); reveal(); },
      onLayout: reveal,
      onContentSizeChange: reveal,
      onChange: reveal,
    };
  }

  return {
    open, input, scroll,
    label: (index: number) => ({ ref: fields[index].label }),
    focus: (index: number) => fields[index].input.current?.focus(),
    padding: open ? { paddingBottom: overlap + clearance } : undefined,
    scrollProps: {
      keyboardShouldPersistTaps: 'handled' as const,
      keyboardDismissMode: 'none' as const,
      automaticallyAdjustKeyboardInsets: false,
      onLayout: reveal,
      onContentSizeChange: reveal,
      scrollEventThrottle: 16,
      onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        offset.current = event.nativeEvent.contentOffset.y;
      },
    },
  };
}
