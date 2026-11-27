import { useEffect, useMemo, useRef, useCallback, useState } from 'react';
import { useColorScheme, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  withDelay,
  interpolate,
  Easing,
} from 'react-native-reanimated';
import type { FormingMember } from '~/components/forming-block';
import { blendColors } from '~/lib/member-colors';

interface Props {
  members: FormingMember[];
  periodStatus: 'open' | 'wobbling' | 'survived' | 'collapsed';
}

const BLOCK_SIZE = 40;
const TOWER_HEIGHT = 220;
const STACK_GAP = 2;
const DROP_DISTANCE = 160;

function StackedBlock({ color, index }: { color: string; index: number }) {
  return (
    <View
      style={{
        height: BLOCK_SIZE,
        backgroundColor: color,
        borderRadius: 4,
        opacity: 0.7 - index * 0.12,
      }}
    />
  );
}

function DroppingBlock({
  color,
  targetY,
  shouldDrop,
  onLanded,
}: {
  color: string;
  targetY: number;
  shouldDrop: boolean;
  onLanded: () => void;
}) {
  const dropProgress = useSharedValue(0);
  const squishProgress = useSharedValue(0);
  const hasDropped = useRef(false);

  const triggerLanded = useCallback(() => {
    onLanded();
  }, [onLanded]);

  useEffect(() => {
    if (shouldDrop && !hasDropped.current) {
      hasDropped.current = true;

      // Accelerating fall
      dropProgress.value = 0;
      dropProgress.value = withTiming(1, {
        duration: 450,
        easing: Easing.in(Easing.quad),
      });

      // Squish on impact — delayed to match landing
      squishProgress.value = 0;
      squishProgress.value = withDelay(
        440,
        withSequence(
          // Impact squish: compress vertically, expand horizontally
          withTiming(1, { duration: 60, easing: Easing.in(Easing.cubic) }),
          // Bounce back overshoot
          withSpring(0, { damping: 6, stiffness: 400, mass: 0.8 })
        )
      );

      // Notify parent after landing
      setTimeout(triggerLanded, 500);
    }
  }, [shouldDrop, dropProgress, squishProgress, triggerLanded]);

  const blockStyle = useAnimatedStyle(() => {
    const yPosition = interpolate(dropProgress.value, [0, 1], [-DROP_DISTANCE, targetY]);

    // Slight rotation during fall for personality
    const rotation = interpolate(dropProgress.value, [0, 0.3, 0.8, 1], [0, 2, -1, 0]);

    // Squish deformation on impact
    const squishX = interpolate(squishProgress.value, [0, 1], [1, 1.25]);
    const squishY = interpolate(squishProgress.value, [0, 1], [1, 0.65]);

    return {
      transform: [
        { translateY: yPosition },
        { rotate: `${rotation}deg` },
        { scaleX: squishX },
        { scaleY: squishY },
      ],
      opacity: interpolate(dropProgress.value, [0, 0.05], [0, 1]),
    };
  });

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: 0,
          right: 0,
          height: BLOCK_SIZE,
          backgroundColor: color,
          borderRadius: 4,
        },
        blockStyle,
      ]}
    />
  );
}

function ShockwaveRing({ shouldFire, yPosition }: { shouldFire: boolean; yPosition: number }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (shouldFire) {
      progress.value = 0;
      progress.value = withDelay(
        450,
        withTiming(1, { duration: 400, easing: Easing.out(Easing.cubic) })
      );
    }
  }, [shouldFire, progress]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.2, 1], [0, 0.6, 0]),
    transform: [
      { scaleX: interpolate(progress.value, [0, 1], [0.5, 1.6]) },
      { scaleY: interpolate(progress.value, [0, 1], [1, 0.3]) },
    ],
  }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: -10,
          right: -10,
          top: yPosition + BLOCK_SIZE - 6,
          height: 12,
          borderRadius: 6,
          borderWidth: 2,
          borderColor: 'rgba(255,255,255,0.4)',
          backgroundColor: 'transparent',
        },
        ringStyle,
      ]}
    />
  );
}

function ImpactParticle({
  shouldFire,
  yPosition,
  xOffset,
  delay,
  color,
}: {
  shouldFire: boolean;
  yPosition: number;
  xOffset: number;
  delay: number;
  color: string;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (shouldFire) {
      progress.value = 0;
      progress.value = withDelay(
        450 + delay,
        withTiming(1, { duration: 350, easing: Easing.out(Easing.cubic) })
      );
    }
  }, [shouldFire, progress, delay]);

  const particleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.1, 0.6, 1], [0, 1, 0.5, 0]),
    transform: [
      { translateX: interpolate(progress.value, [0, 1], [0, xOffset]) },
      { translateY: interpolate(progress.value, [0, 0.3, 1], [0, -18, 8]) },
      { scale: interpolate(progress.value, [0, 0.2, 1], [0, 1.2, 0.3]) },
    ],
  }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: '50%',
          top: yPosition + BLOCK_SIZE / 2,
          marginLeft: -3,
          width: 6,
          height: 6,
          borderRadius: 3,
          backgroundColor: color,
        },
        particleStyle,
      ]}
    />
  );
}

function TowerShake({
  shouldShake,
  children,
}: {
  shouldShake: boolean;
  children: React.ReactNode;
}) {
  const shakeProgress = useSharedValue(0);

  useEffect(() => {
    if (shouldShake) {
      shakeProgress.value = 0;
      shakeProgress.value = withDelay(
        445,
        withSequence(
          withTiming(1, { duration: 50 }),
          withTiming(-0.6, { duration: 50 }),
          withTiming(0.3, { duration: 50 }),
          withTiming(-0.15, { duration: 50 }),
          withTiming(0, { duration: 60 })
        )
      );
    }
  }, [shouldShake, shakeProgress]);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: shakeProgress.value * 4 }],
  }));

  return <Animated.View style={shakeStyle}>{children}</Animated.View>;
}

export function BlockDropDemo({ members, periodStatus }: Props) {
  const colorScheme = useColorScheme() ?? 'light';
  const counted = useMemo(() => members.filter((m) => m.standing !== 'excluded'), [members]);
  const metColors = useMemo(
    () => counted.filter((m) => m.standing === 'met').map((m) => m.color),
    [counted]
  );
  const blendedColor = useMemo(() => blendColors(metColors), [metColors]);

  const allMet = counted.length > 0 && counted.every((m) => m.standing === 'met');
  const isSurvived = periodStatus === 'survived';
  const isCollapsing = periodStatus === 'collapsed';

  const [landed, setLanded] = useState(false);
  const shouldDrop = isSurvived && allMet;

  // Reset landed when status resets
  const prevStatus = useRef(periodStatus);
  useEffect(() => {
    if (periodStatus === 'open' && prevStatus.current !== 'open') {
      setLanded(false);
    }
    prevStatus.current = periodStatus;
  }, [periodStatus]);

  const collapseProgress = useSharedValue(0);
  useEffect(() => {
    if (isCollapsing) {
      collapseProgress.value = 0;
      collapseProgress.value = withTiming(1, { duration: 500, easing: Easing.in(Easing.cubic) });
    }
  }, [isCollapsing, collapseProgress]);

  const collapseStyle = useAnimatedStyle(() => ({
    opacity: interpolate(collapseProgress.value, [0, 1], [1, 0]),
    transform: [{ translateY: interpolate(collapseProgress.value, [0, 1], [0, 30]) }],
  }));

  // Existing tower blocks (fake stack)
  const existingBlocks = [{ color: '#64748B' }, { color: '#64748B' }, { color: '#64748B' }];

  const landingY = TOWER_HEIGHT - (existingBlocks.length + 1) * (BLOCK_SIZE + STACK_GAP);

  const outerBorder = colorScheme === 'dark' ? 'rgba(148,163,184,0.3)' : 'rgba(100,116,139,0.25)';

  // Particle specs
  const particles = [
    { xOffset: -30, delay: 0 },
    { xOffset: 30, delay: 20 },
    { xOffset: -18, delay: 40 },
    { xOffset: 22, delay: 30 },
    { xOffset: -40, delay: 60 },
    { xOffset: 36, delay: 50 },
  ];

  return (
    <Animated.View style={isCollapsing ? collapseStyle : undefined}>
      <View
        style={{
          borderWidth: 1,
          borderColor: outerBorder,
          borderRadius: 4,
          overflow: 'hidden',
          position: 'relative',
          height: TOWER_HEIGHT,
        }}
      >
        <TowerShake shouldShake={shouldDrop}>
          {/* Foundation line */}
          <View
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: 3,
              backgroundColor: colorScheme === 'dark' ? '#475569' : '#94A3B8',
              borderRadius: 1,
            }}
          />

          {/* Existing tower blocks */}
          <View
            style={{
              position: 'absolute',
              bottom: 6,
              left: 8,
              right: 8,
              gap: STACK_GAP,
            }}
          >
            {existingBlocks.map((block, i) => (
              <StackedBlock key={i} color={block.color} index={existingBlocks.length - 1 - i} />
            ))}

            {/* Landed block (shown after drop completes) */}
            {landed && (
              <View
                style={{
                  height: BLOCK_SIZE,
                  backgroundColor: blendedColor || '#3B82F6',
                  borderRadius: 4,
                }}
              />
            )}
          </View>

          {/* Dropping block */}
          {shouldDrop && !landed && (
            <View style={{ position: 'absolute', left: 8, right: 8, top: 0, bottom: 0 }}>
              <DroppingBlock
                color={blendedColor || '#3B82F6'}
                targetY={landingY}
                shouldDrop={shouldDrop}
                onLanded={() => setLanded(true)}
              />
            </View>
          )}

          {/* Shockwave ring */}
          {shouldDrop && (
            <View style={{ position: 'absolute', left: 8, right: 8, top: 0, bottom: 0 }}>
              <ShockwaveRing shouldFire={shouldDrop} yPosition={landingY} />
            </View>
          )}

          {/* Impact particles */}
          {shouldDrop && (
            <View style={{ position: 'absolute', left: 8, right: 8, top: 0, bottom: 0 }}>
              {particles.map((p, i) => (
                <ImpactParticle
                  key={i}
                  shouldFire={shouldDrop}
                  yPosition={landingY}
                  xOffset={p.xOffset}
                  delay={p.delay}
                  color={blendedColor || '#3B82F6'}
                />
              ))}
            </View>
          )}
        </TowerShake>

        {/* Progress indicator — member dots at top */}
        <View
          style={{
            position: 'absolute',
            top: 8,
            left: 0,
            right: 0,
            flexDirection: 'row',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          {counted.map((m) => (
            <View
              key={m.membershipId}
              style={{
                width: 12,
                height: 12,
                borderRadius: 6,
                backgroundColor: m.standing === 'met' ? m.color : 'transparent',
                borderWidth: m.standing === 'met' ? 0 : 1.5,
                borderColor: m.color,
                opacity: m.standing === 'met' ? 1 : 0.35,
              }}
            />
          ))}
        </View>
      </View>
    </Animated.View>
  );
}
