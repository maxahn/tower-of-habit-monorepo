import { useEffect, useMemo, useRef } from 'react';
import { useColorScheme } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  interpolate,
  Easing,
} from 'react-native-reanimated';
import { blendColors } from '~/lib/member-colors';

export interface FormingMember {
  membershipId: string;
  color: string;
  standing: 'met' | 'short' | 'excused' | 'excluded';
}

interface FormingBlockProps {
  members: FormingMember[];
  periodStatus: 'open' | 'wobbling' | 'survived' | 'collapsed';
}

const STRIPE_HEIGHT = 24;
const COLLAPSE_FADE_DURATION = 400;

function MemberStripe({ color, isMet }: { color: string; isMet: boolean }) {
  const slideProgress = useSharedValue(isMet ? 1 : 0);
  const prevMet = useRef(isMet);

  useEffect(() => {
    if (isMet && !prevMet.current) {
      slideProgress.value = 0;
      slideProgress.value = withSpring(1, { damping: 12, stiffness: 180 });
    }
    prevMet.current = isMet;
  }, [isMet, slideProgress]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: slideProgress.value,
    transform: [
      { translateX: interpolate(slideProgress.value, [0, 1], [-60, 0]) },
      {
        scaleY: interpolate(slideProgress.value, [0, 0.8, 1], [0.6, 1.1, 1]),
      },
    ],
  }));

  return (
    <Animated.View
      style={[
        {
          height: STRIPE_HEIGHT,
          backgroundColor: isMet ? color : 'transparent',
          borderWidth: isMet ? 0 : 1,
          borderColor: color,
          borderStyle: 'dashed',
          borderRadius: 2,
          opacity: isMet ? 1 : 0.3,
        },
        isMet ? animStyle : undefined,
      ]}
    />
  );
}

export function FormingBlock({ members, periodStatus }: FormingBlockProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const counted = useMemo(() => members.filter((m) => m.standing !== 'excluded'), [members]);
  const metCount = useMemo(() => counted.filter((m) => m.standing === 'met').length, [counted]);
  const allMet = metCount === counted.length && counted.length > 0;

  const solidifyProgress = useSharedValue(0);
  const collapseProgress = useSharedValue(0);
  const prevStatus = useRef(periodStatus);

  useEffect(() => {
    if (periodStatus === 'survived' && prevStatus.current !== 'survived') {
      solidifyProgress.value = 0;
      solidifyProgress.value = withSequence(
        withTiming(0.5, { duration: 200, easing: Easing.in(Easing.cubic) }),
        withSpring(1, { damping: 8, stiffness: 200 })
      );
    }
    if (periodStatus === 'collapsed' && prevStatus.current !== 'collapsed') {
      collapseProgress.value = 0;
      collapseProgress.value = withTiming(1, {
        duration: COLLAPSE_FADE_DURATION,
        easing: Easing.in(Easing.cubic),
      });
    }
    prevStatus.current = periodStatus;
  }, [periodStatus, solidifyProgress, collapseProgress]);

  const glowFraction = counted.length > 0 ? metCount / counted.length : 0;

  const glowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(glowFraction, [0, 0.5, 1], [0, 0.15, 0.4]),
  }));

  const metColors = useMemo(
    () => counted.filter((m) => m.standing === 'met').map((m) => m.color),
    [counted]
  );
  const blendedColor = useMemo(() => blendColors(metColors), [metColors]);

  const solidifyStyle = useAnimatedStyle(() => ({
    opacity: solidifyProgress.value,
    transform: [
      {
        scaleX: interpolate(solidifyProgress.value, [0, 0.5, 1], [1, 1.08, 1]),
      },
    ],
  }));

  const stripesStyle = useAnimatedStyle(() => ({
    opacity: interpolate(solidifyProgress.value, [0, 0.6], [1, 0]),
  }));

  const collapseStyle = useAnimatedStyle(() => ({
    opacity: interpolate(collapseProgress.value, [0, 1], [1, 0]),
    transform: [
      { translateY: interpolate(collapseProgress.value, [0, 1], [0, 20]) },
      { scaleX: interpolate(collapseProgress.value, [0, 0.5, 1], [1, 1.05, 0.7]) },
    ],
  }));

  const isSolidified = periodStatus === 'survived';
  const isCollapsing = periodStatus === 'collapsed';

  const outerBorderColor =
    colorScheme === 'dark' ? 'rgba(148,163,184,0.3)' : 'rgba(100,116,139,0.25)';

  return (
    <Animated.View
      style={[
        {
          borderWidth: 1,
          borderColor: outerBorderColor,
          borderRadius: 4,
          overflow: 'hidden',
          position: 'relative',
        },
        isCollapsing ? collapseStyle : undefined,
      ]}
    >
      {/* Glow background */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: allMet ? blendedColor : (metColors[0] ?? '#3B82F6'),
            borderRadius: 4,
          },
          glowStyle,
        ]}
      />

      {/* Solidified overlay */}
      {isSolidified && (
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
            solidifyStyle,
          ]}
        />
      )}

      {/* Stripes */}
      <Animated.View style={[{ gap: 1, padding: 2 }, isSolidified ? stripesStyle : undefined]}>
        {counted.map((member) => (
          <MemberStripe
            key={member.membershipId}
            color={member.color}
            isMet={member.standing === 'met'}
          />
        ))}
      </Animated.View>
    </Animated.View>
  );
}
