import { useEffect, useMemo, useRef } from 'react';
import { useColorScheme, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  withRepeat,
  interpolate,
  Easing,
} from 'react-native-reanimated';
import type { FormingMember } from '~/components/forming-block';
import { blendColors } from '~/lib/member-colors';

interface Props {
  members: FormingMember[];
  periodStatus: 'open' | 'wobbling' | 'survived' | 'collapsed';
}

const BLOCK_HEIGHT = 48;

export function EmberBlock({ members, periodStatus }: Props) {
  const colorScheme = useColorScheme() ?? 'light';
  const counted = useMemo(() => members.filter((m) => m.standing !== 'excluded'), [members]);
  const metCount = useMemo(() => counted.filter((m) => m.standing === 'met').length, [counted]);
  const glowFraction = counted.length > 0 ? metCount / counted.length : 0;

  const pulsePhase = useSharedValue(0);
  const igniteProgress = useSharedValue(0);
  const collapseProgress = useSharedValue(0);
  const prevStatus = useRef(periodStatus);

  useEffect(() => {
    if (glowFraction > 0 && glowFraction < 1) {
      pulsePhase.value = 0;
      pulsePhase.value = withRepeat(
        withTiming(1, {
          duration: 1500 + (1 - glowFraction) * 1000,
          easing: Easing.inOut(Easing.sin),
        }),
        -1,
        true
      );
    } else {
      pulsePhase.value = withTiming(0, { duration: 300 });
    }
  }, [glowFraction, pulsePhase]);

  useEffect(() => {
    if (periodStatus === 'survived' && prevStatus.current !== 'survived') {
      igniteProgress.value = 0;
      igniteProgress.value = withSequence(
        withTiming(1.2, { duration: 200, easing: Easing.out(Easing.cubic) }),
        withSpring(1, { damping: 10, stiffness: 200 })
      );
    }
    if (periodStatus === 'collapsed' && prevStatus.current !== 'collapsed') {
      collapseProgress.value = 0;
      collapseProgress.value = withTiming(1, { duration: 500, easing: Easing.in(Easing.cubic) });
    }
    prevStatus.current = periodStatus;
  }, [periodStatus, igniteProgress, collapseProgress]);

  const metColors = useMemo(
    () => counted.filter((m) => m.standing === 'met').map((m) => m.color),
    [counted]
  );
  const blendedColor = useMemo(() => blendColors(metColors), [metColors]);
  const warmColor = metColors.length > 0 ? blendedColor : '#F59E0B';

  const isSurvived = periodStatus === 'survived';
  const isCollapsing = periodStatus === 'collapsed';

  const emberStyle = useAnimatedStyle(() => {
    const baseOpacity = interpolate(glowFraction, [0, 0.33, 0.66, 1], [0.08, 0.2, 0.4, 0.7]);
    const pulse = interpolate(pulsePhase.value, [0, 1], [0, 0.12]);
    return {
      opacity: baseOpacity + pulse,
      backgroundColor: warmColor,
    };
  });

  const sparkStyle = useAnimatedStyle(() => ({
    opacity: interpolate(glowFraction, [0, 0.5, 1], [0, 0.3, 0.8]),
    transform: [{ scale: interpolate(pulsePhase.value, [0, 1], [0.95, 1.05]) }],
  }));

  const igniteStyle = useAnimatedStyle(() => ({
    opacity: isSurvived ? interpolate(igniteProgress.value, [0, 0.5, 1, 1.2], [0, 1, 0.9, 0.9]) : 0,
    transform: [
      {
        scale: isSurvived
          ? interpolate(igniteProgress.value, [0, 0.5, 1, 1.2], [0.8, 1.15, 1.05, 1])
          : 1,
      },
    ],
  }));

  const collapseStyle = useAnimatedStyle(() => ({
    opacity: interpolate(collapseProgress.value, [0, 0.6, 1], [1, 0.3, 0]),
    transform: [{ scale: interpolate(collapseProgress.value, [0, 1], [1, 0.85]) }],
  }));

  const outerBorder = colorScheme === 'dark' ? 'rgba(148,163,184,0.3)' : 'rgba(100,116,139,0.25)';
  const dimBg = colorScheme === 'dark' ? 'rgba(30,41,59,0.4)' : 'rgba(241,245,249,0.5)';

  return (
    <Animated.View style={isCollapsing ? collapseStyle : undefined}>
      <View
        style={{
          borderWidth: 1,
          borderColor: outerBorder,
          borderRadius: 4,
          overflow: 'hidden',
          position: 'relative',
          height: BLOCK_HEIGHT,
          backgroundColor: dimBg,
        }}
      >
        {/* Ember glow layer */}
        <Animated.View
          style={[
            { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 4 },
            emberStyle,
          ]}
        />

        {/* Spark dots — one per met member */}
        <Animated.View
          style={[
            {
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              flexDirection: 'row',
              justifyContent: 'space-evenly',
              alignItems: 'center',
            },
            sparkStyle,
          ]}
        >
          {counted.map((m) => (
            <View
              key={m.membershipId}
              style={{
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: m.standing === 'met' ? m.color : 'transparent',
                borderWidth: m.standing === 'met' ? 0 : 1,
                borderColor: m.color,
                opacity: m.standing === 'met' ? 1 : 0.3,
              }}
            />
          ))}
        </Animated.View>

        {/* Ignition flash */}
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
              igniteStyle,
            ]}
          />
        )}
      </View>
    </Animated.View>
  );
}
