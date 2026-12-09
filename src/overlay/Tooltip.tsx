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
  act,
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
  const fonts = theme.fonts;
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
        style={[styles.title, face(fonts?.title), { color: theme.text }]}
      >
        {step.title}
      </Text>
      {step.body ? (
        <Text
          style={[
            styles.body,
            face(fonts?.body, false),
            { color: theme.muted },
          ]}
        >
          {step.body}
        </Text>
      ) : null}
      <View style={styles.row}>
        <Text
          style={[
            styles.progress,
            face(fonts?.body, false),
            { color: theme.muted },
          ]}
        >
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
              primary={!step.action}
            />
          ) : null}
        </View>
      </View>
      {step.action ? (
        <Action
          label={step.action.label}
          onPress={act}
          theme={theme}
          testID="walkabout-action"
          primary
          wide
        />
      ) : null}
    </View>
  );
}

function Action({
  label,
  onPress,
  theme,
  testID,
  primary = false,
  wide = false,
}: {
  label: string;
  onPress: () => void;
  theme: WalkaboutTheme;
  testID: string;
  primary?: boolean;
  wide?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      testID={testID}
      hitSlop={6}
      style={({ pressed }) => [
        styles.action,
        wide && styles.wide,
        primary && { backgroundColor: theme.accent },
        pressed && styles.pressed,
      ]}
    >
      <Text
        style={[
          styles.label,
          face(theme.fonts?.button),
          { color: primary ? theme.onAccent : theme.muted },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * A given family is used as is; without one, the system font is made
 * semibold where `semibold` asks for it. Body text passes no weight.
 */
function face(family: string | undefined, semibold = true) {
  if (family) return { fontFamily: family };
  return semibold ? styles.semibold : null;
}

const styles = StyleSheet.create({
  semibold: { fontWeight: '600' },
  card: { padding: 16, gap: 6 },
  title: { fontSize: 17 },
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
  wide: { alignSelf: 'stretch', marginTop: 12 },
  label: { fontSize: 15 },
  pressed: { opacity: 0.7 },
});
