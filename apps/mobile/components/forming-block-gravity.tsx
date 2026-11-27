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

const ORB_SIZE = 28;
const HOVER_ZONE_HEIGHT = 80;

function FloatingOrb({
  color,
  isMet,
  index,
  total,
}: {
  color: string;
  isMet: boolean;
  index: number;
  total: number;
}) {
  const dropProgress = useSharedValue(isMet ? 1 : 0);
  const bobPhase = useSharedValue(0);
  const prevMet = useRef(isMet);

  useEffect(() => {
    if (isMet && !prevMet.current) {
      dropProgress.value = 0;
      dropProgress.value = withSpring(1, { damping: 10, stiffness: 150, mass: 1.2 });
    }
    prevMet.current = isMet;
  }, [isMet, dropProgress]);

  useEffect(() => {
    if (isMet) {
      bobPhase.value = 0;
      bobPhase.value = withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.sin) });
    }
  }, [isMet, bobPhase]);

  const xPos = ((index + 1) / (total + 1)) * 100;

  const orbStyle = useAnimatedStyle(() => {
    const baseY = isMet ? interpolate(dropProgress.value, [0, 1], [-40, 0]) : 0;
    const bob = isMet ? interpolate(bobPhase.value, [0, 0.5, 1], [0, -4, 0]) : 0;

    return {
      opacity: isMet ? dropProgress.value : 0.25,
      transform: [
        { translateY: baseY + bob },
        { scale: isMet ? interpolate(dropProgress.value, [0, 0.7, 1], [0.3, 1.15, 1]) : 0.8 },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: `${xPos}%`,
          top: HOVER_ZONE_HEIGHT / 2 - ORB_SIZE / 2,
          marginLeft: -ORB_SIZE / 2,
          width: ORB_SIZE,
          height: ORB_SIZE,
          borderRadius: ORB_SIZE / 2,
          backgroundColor: color,
          borderWidth: isMet ? 0 : 2,
          borderColor: color,
          borderStyle: isMet ? 'solid' : 'dashed',
        },
        orbStyle,
      ]}
    />
  );
}

export function GravityWellBlock({ members, periodStatus }: Props) {
  const colorScheme = useColorScheme() ?? 'light';
  const counted = useMemo(() => members.filter((m) => m.standing !== 'excluded'), [members]);

  const slamProgress = useSharedValue(0);
  const collapseProgress = useSharedValue(0);
  const prevStatus = useRef(periodStatus);

  useEffect(() => {
    if (periodStatus === 'survived' && prevStatus.current !== 'survived') {
      slamProgress.value = 0;
      slamProgress.value = withSequence(
        withTiming(0.6, { duration: 150, easing: Easing.in(Easing.cubic) }),
        withSpring(1, { damping: 6, stiffness: 300 })
      );
    }
    if (periodStatus === 'collapsed' && prevStatus.current !== 'collapsed') {
      collapseProgress.value = 0;
      collapseProgress.value = withTiming(1, { duration: 400, easing: Easing.in(Easing.cubic) });
    }
    prevStatus.current = periodStatus;
  }, [periodStatus, slamProgress, collapseProgress]);

  const metColors = useMemo(
    () => counted.filter((m) => m.standing === 'met').map((m) => m.color),
    [counted]
  );
  const blendedColor = useMemo(() => blendColors(metColors), [metColors]);

  const isSurvived = periodStatus === 'survived';
  const isCollapsing = periodStatus === 'collapsed';

  const orbsStyle = useAnimatedStyle(() => ({
    opacity: isSurvived ? interpolate(slamProgress.value, [0, 0.5], [1, 0]) : 1,
    transform: [
      {
        translateY: isSurvived ? interpolate(slamProgress.value, [0, 0.6, 1], [0, 30, 30]) : 0,
      },
      {
        scaleY: isSurvived ? interpolate(slamProgress.value, [0.4, 0.6], [1, 0.2]) : 1,
      },
    ],
  }));

  const solidBlockStyle = useAnimatedStyle(() => ({
    opacity: isSurvived ? interpolate(slamProgress.value, [0.4, 0.7], [0, 1]) : 0,
    transform: [
      {
        scaleX: isSurvived ? interpolate(slamProgress.value, [0.4, 0.6, 1], [1.3, 1.08, 1]) : 1,
      },
      {
        scaleY: isSurvived ? interpolate(slamProgress.value, [0.4, 0.6, 1], [0.5, 1.05, 1]) : 1,
      },
    ],
  }));

  const collapseStyle = useAnimatedStyle(() => ({
    opacity: interpolate(collapseProgress.value, [0, 1], [1, 0]),
    transform: [{ translateY: interpolate(collapseProgress.value, [0, 1], [0, 30]) }],
  }));

  const outerBorder = colorScheme === 'dark' ? 'rgba(148,163,184,0.3)' : 'rgba(100,116,139,0.25)';

  return (
    <Animated.View style={isCollapsing ? collapseStyle : undefined}>
      <View
        style={{
          borderWidth: 1,
          borderColor: outerBorder,
          borderRadius: 4,
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {/* Hovering orbs zone */}
        <Animated.View style={[{ height: HOVER_ZONE_HEIGHT, position: 'relative' }, orbsStyle]}>
          {counted.map((m, i) => (
            <FloatingOrb
              key={m.membershipId}
              color={m.color}
              isMet={m.standing === 'met'}
              index={i}
              total={counted.length}
            />
          ))}
        </Animated.View>

        {/* Solid block that appears on slam */}
        {isSurvived && (
          <Animated.View
            style={[
              {
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                height: 32,
                backgroundColor: blendedColor,
                borderRadius: 2,
              },
              solidBlockStyle,
            ]}
          />
        )}
      </View>
    </Animated.View>
  );
}
