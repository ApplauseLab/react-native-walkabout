import { useContext, useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Pressable,
  StyleSheet,
  Text,
  View,
  type HostInstance,
} from 'react-native';
import { LookContext } from '../context';
import type { TooltipProps, WalkaboutTheme } from '../types';

/** The built-in tooltip: title, body, progress, Skip, Back and Next. */
export function Tooltip({
  step,
  index,
  count,
  next,
  back,
  skip,
}: TooltipProps) {
  const look = useContext(LookContext);
  const title = useRef<HostInstance>(null);

  // Screen readers start on the step, not wherever focus was in the app.
  useEffect(() => {
    if (title.current)
      AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus');
  }, []);

  if (!look) return null;
  const { theme, labels } = look;
  const font = theme.fontFamily ? { fontFamily: theme.fontFamily } : null;
  const manual = step.advance === undefined || step.advance === 'button';
  const last = index === count - 1;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderRadius: theme.radius },
      ]}
    >
      <Text
        ref={title}
        accessibilityRole="header"
        style={[styles.title, font, { color: theme.text }]}
      >
        {step.title}
      </Text>
      {step.body ? (
        <Text style={[styles.body, font, { color: theme.muted }]}>
          {step.body}
        </Text>
      ) : null}
      <View style={styles.row}>
        <Text style={[styles.progress, font, { color: theme.muted }]}>
          {labels.progress(index, count)}
        </Text>
        <View style={styles.actions}>
          {last && manual ? null : (
            <Action
              label={labels.skip}
              onPress={skip}
              theme={theme}
              testID="walkabout-skip"
            />
          )}
          {index > 0 ? (
            <Action
              label={labels.back}
              onPress={back}
              theme={theme}
              testID="walkabout-back"
            />
          ) : null}
          {manual ? (
            <Action
              label={last ? labels.done : labels.next}
              onPress={next}
              theme={theme}
              testID="walkabout-next"
              primary
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}

function Action({
  label,
  onPress,
  theme,
  testID,
  primary = false,
}: {
  label: string;
  onPress: () => void;
  theme: WalkaboutTheme;
  testID: string;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      testID={testID}
      hitSlop={6}
      style={({ pressed }) => [
        styles.action,
        primary && { backgroundColor: theme.accent },
        pressed && styles.pressed,
      ]}
    >
      <Text
        style={[
          styles.label,
          theme.fontFamily ? { fontFamily: theme.fontFamily } : null,
          { color: primary ? theme.onAccent : theme.muted },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 6 },
  title: { fontSize: 17, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 21 },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  progress: { fontSize: 13, flex: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  action: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  label: { fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
