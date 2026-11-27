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

const BLOCK_HEIGHT = 64;

function ScaffoldFace({
  color,
  isMet,
  side,
}: {
  color: string;
  isMet: boolean;
  side: 'left' | 'right' | 'top';
}) {
  const fillProgress = useSharedValue(isMet ? 1 : 0);
  const prevMet = useRef(isMet);

  useEffect(() => {
    if (isMet && !prevMet.current) {
      fillProgress.value = 0;
      fillProgress.value = withSpring(1, { damping: 10, stiffness: 160 });
    }
    prevMet.current = isMet;
  }, [isMet, fillProgress]);

  const position =
    side === 'left'
      ? { left: 0, top: 0, bottom: 0, width: '33%' as const }
      : side === 'right'
        ? { right: 0, top: 0, bottom: 0, width: '33%' as const }
        : { left: 0, right: 0, top: 0, height: '50%' as const };

  const fillStyle = useAnimatedStyle(() => {
    const baseOrigin =
      side === 'left'
        ? { scaleX: fillProgress.value }
        : side === 'right'
          ? { scaleX: fillProgress.value }
          : { scaleY: fillProgress.value };

    return {
      opacity: isMet ? interpolate(fillProgress.value, [0, 0.3, 1], [0, 0.6, 1]) : 0,
      transform: [baseOrigin],
    };
  });

  const outlineStyle = useAnimatedStyle(() => ({
    opacity: isMet ? interpolate(fillProgress.value, [0, 1], [0.3, 0]) : 0.3,
  }));

  return (
    <>
      {/* Dashed outline */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            ...position,
            borderWidth: 1,
            borderColor: color,
            borderStyle: 'dashed',
            borderRadius: 2,
          },
          outlineStyle,
        ]}
      />
      {/* Solid fill */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            ...position,
            backgroundColor: color,
            borderRadius: 2,
          },
          fillStyle,
        ]}
      />
    </>
  );
}

export function ScaffoldBlock({ members, periodStatus }: Props) {
  const colorScheme = useColorScheme() ?? 'light';
  const counted = useMemo(() => members.filter((m) => m.standing !== 'excluded'), [members]);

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
      collapseProgress.value = withTiming(1, { duration: 400, easing: Easing.in(Easing.cubic) });
    }
    prevStatus.current = periodStatus;
  }, [periodStatus, solidifyProgress, collapseProgress]);

  const metColors = useMemo(
    () => counted.filter((m) => m.standing === 'met').map((m) => m.color),
    [counted]
  );
  const blendedColor = useMemo(() => blendColors(metColors), [metColors]);

  const isSurvived = periodStatus === 'survived';
  const isCollapsing = periodStatus === 'collapsed';

  const sides: ('left' | 'right' | 'top')[] = ['left', 'right', 'top'];

  const solidStyle = useAnimatedStyle(() => ({
    opacity: isSurvived ? solidifyProgress.value : 0,
    transform: [{ scaleX: interpolate(solidifyProgress.value, [0, 0.5, 1], [1, 1.06, 1]) }],
  }));

  const facesStyle = useAnimatedStyle(() => ({
    opacity: isSurvived ? interpolate(solidifyProgress.value, [0, 0.6], [1, 0]) : 1,
  }));

  const collapseStyle = useAnimatedStyle(() => ({
    opacity: interpolate(collapseProgress.value, [0, 1], [1, 0]),
    transform: [
      { translateY: interpolate(collapseProgress.value, [0, 1], [0, 20]) },
      { scaleX: interpolate(collapseProgress.value, [0, 0.5, 1], [1, 1.05, 0.7]) },
    ],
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
          height: BLOCK_HEIGHT,
        }}
      >
        {/* Scaffold faces */}
        <Animated.View
          style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, facesStyle]}
        >
          {counted.map((m, i) => (
            <ScaffoldFace
              key={m.membershipId}
              color={m.color}
              isMet={m.standing === 'met'}
              side={sides[i % sides.length]!}
            />
          ))}
        </Animated.View>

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
