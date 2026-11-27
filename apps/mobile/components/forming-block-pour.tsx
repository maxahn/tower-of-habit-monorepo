import { useEffect, useMemo, useRef } from 'react';
import { useColorScheme, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  interpolate,
  Easing,
} from 'react-native-reanimated';
import type { FormingMember } from '~/components/forming-block';
import { blendColors } from '~/lib/member-colors';

interface Props {
  members: FormingMember[];
  periodStatus: 'open' | 'wobbling' | 'survived' | 'collapsed';
}

const MOLD_HEIGHT = 64;

export function MoltenPourBlock({ members, periodStatus }: Props) {
  const colorScheme = useColorScheme() ?? 'light';
  const counted = useMemo(() => members.filter((m) => m.standing !== 'excluded'), [members]);
  const metCount = useMemo(() => counted.filter((m) => m.standing === 'met').length, [counted]);
  const fillFraction = counted.length > 0 ? metCount / counted.length : 0;

  const fillLevel = useSharedValue(fillFraction);
  const prevFill = useRef(fillFraction);

  useEffect(() => {
    if (fillFraction !== prevFill.current) {
      fillLevel.value = withSpring(fillFraction, { damping: 14, stiffness: 120 });
    }
    prevFill.current = fillFraction;
  }, [fillFraction, fillLevel]);

  const coolProgress = useSharedValue(0);
  const collapseProgress = useSharedValue(0);
  const prevStatus = useRef(periodStatus);

  useEffect(() => {
    if (periodStatus === 'survived' && prevStatus.current !== 'survived') {
      coolProgress.value = 0;
      coolProgress.value = withSequence(
        withTiming(0.5, { duration: 300, easing: Easing.in(Easing.cubic) }),
        withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) })
      );
    }
    if (periodStatus === 'collapsed' && prevStatus.current !== 'collapsed') {
      collapseProgress.value = 0;
      collapseProgress.value = withTiming(1, { duration: 400, easing: Easing.in(Easing.cubic) });
    }
    prevStatus.current = periodStatus;
  }, [periodStatus, coolProgress, collapseProgress]);

  const metColors = useMemo(
    () => counted.filter((m) => m.standing === 'met').map((m) => m.color),
    [counted]
  );
  const blendedColor = useMemo(() => blendColors(metColors), [metColors]);
  const moltenColor = metColors.length > 0 ? blendedColor : '#94A3B8';

  const isSurvived = periodStatus === 'survived';
  const isCollapsing = periodStatus === 'collapsed';

  const fillStyle = useAnimatedStyle(() => ({
    height: interpolate(fillLevel.value, [0, 1], [0, MOLD_HEIGHT]),
    backgroundColor: moltenColor,
    opacity: isSurvived ? interpolate(coolProgress.value, [0, 0.5], [1, 0.6]) : 0.85,
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(fillLevel.value, [0, 0.5, 1], [0, 0.2, 0.5]),
    backgroundColor: moltenColor,
  }));

  const solidStyle = useAnimatedStyle(() => ({
    opacity: isSurvived ? interpolate(coolProgress.value, [0.3, 0.8], [0, 1]) : 0,
    transform: [{ scaleX: interpolate(coolProgress.value, [0.3, 0.6, 1], [1.05, 1.02, 1]) }],
  }));

  const collapseStyle = useAnimatedStyle(() => ({
    opacity: interpolate(collapseProgress.value, [0, 0.8], [1, 0]),
    transform: [
      { translateY: interpolate(collapseProgress.value, [0, 1], [0, 20]) },
      { scaleY: interpolate(collapseProgress.value, [0, 1], [1, 0.5]) },
    ],
  }));

  const outerBorder = colorScheme === 'dark' ? 'rgba(148,163,184,0.3)' : 'rgba(100,116,139,0.25)';
  const moldBg = colorScheme === 'dark' ? 'rgba(30,41,59,0.6)' : 'rgba(241,245,249,0.8)';

  return (
    <Animated.View style={isCollapsing ? collapseStyle : undefined}>
      <View
        style={{
          borderWidth: 1,
          borderColor: outerBorder,
          borderRadius: 4,
          overflow: 'hidden',
          position: 'relative',
          height: MOLD_HEIGHT,
          backgroundColor: moldBg,
        }}
      >
        {/* Glow behind fill */}
        <Animated.View
          style={[
            { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 4 },
            glowStyle,
          ]}
        />

        {/* Liquid fill from bottom */}
        <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
          <Animated.View style={[{ borderRadius: 2 }, fillStyle]} />
        </View>

        {/* Pour markers — small color indicators at fill boundaries */}
        <View
          style={{ position: 'absolute', right: 4, top: 0, bottom: 0, justifyContent: 'flex-end' }}
        >
          {counted.map((m, i) => {
            const markerY = ((i + 1) / counted.length) * MOLD_HEIGHT;
            return (
              <View
                key={m.membershipId}
                style={{
                  position: 'absolute',
                  bottom: markerY - 3,
                  right: 0,
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: m.standing === 'met' ? m.color : 'transparent',
                  borderWidth: m.standing === 'met' ? 0 : 1,
                  borderColor: m.color,
                  opacity: m.standing === 'met' ? 1 : 0.4,
                }}
              />
            );
          })}
        </View>

        {/* Solidified overlay */}
        {isSurvived && (
          <Animated.View
            style={[
              {
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: blendedColor,
                borderRadius: 4,
              },
              solidStyle,
            ]}
          />
        )}
      </View>
    </Animated.View>
  );
}
