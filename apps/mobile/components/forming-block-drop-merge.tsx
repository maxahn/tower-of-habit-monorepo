import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, useColorScheme } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  type SharedValue,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  withDelay,
  withRepeat,
  interpolate,
  Easing,
  cancelAnimation,
} from 'react-native-reanimated';
import type { FormingMember } from '~/components/forming-block';
import { blendColors } from '~/lib/member-colors';

export type MergeStyle = 'impact' | 'phase-through' | 'stack-then-compress';
export type ColorStyle = 'vertical-stripes' | 'horizontal-layers' | 'blended';
export type CollapseStyle = 'crumble' | 'topple' | 'sink' | 'shatter' | 'fade-wobble';
export type PartialBlockBehavior = 'participates' | 'rejects' | 'dissolves';

export interface DropMergeEffects {
  shockwave: boolean;
  particles: boolean;
  shake: boolean;
  rotation: boolean;
}

interface DropMergeProps {
  members: FormingMember[];
  periodStatus: 'open' | 'wobbling' | 'survived' | 'collapsed';
  mergeStyle: MergeStyle;
  colorStyle: ColorStyle;
  effects: DropMergeEffects;
  collapseStyle: CollapseStyle;
  partialBlockBehavior: PartialBlockBehavior;
  shieldConsumed?: boolean;
  wobbleProgress?: number;
}

const BLOCK_SIZE = 40;
const TOWER_HEIGHT = 300;
const STACK_GAP = 2;
const NUM_EXISTING = 3;
const SIDE_PAD = 8;
const FOUNDATION_PAD = 6;

const EXISTING_STACK_HEIGHT = NUM_EXISTING * BLOCK_SIZE + (NUM_EXISTING - 1) * STACK_GAP;
const FORMING_BLOCK_TOP_Y =
  TOWER_HEIGHT - FOUNDATION_PAD - EXISTING_STACK_HEIGHT - STACK_GAP - BLOCK_SIZE;
const GHOST_START_Y = -BLOCK_SIZE;

interface ActiveDrop {
  memberId: string;
  color: string;
  delay: number;
  isFinal: boolean;
}

// ── Ghost block (per-member drop animation) ─────────────────────────

function GhostBlock({
  color,
  delay,
  isFinal,
  mergeStyle,
  enableRotation,
  onLanded,
}: {
  color: string;
  delay: number;
  isFinal: boolean;
  mergeStyle: MergeStyle;
  enableRotation: boolean;
  onLanded: () => void;
}) {
  const drop = useSharedValue(0);
  const merge = useSharedValue(0);
  const flash = useSharedValue(0);
  const mounted = useRef(true);

  useEffect(() => {
    const dur = isFinal ? 300 : 400;
    const ease = isFinal ? Easing.in(Easing.cubic) : Easing.in(Easing.quad);

    drop.value = withDelay(delay, withTiming(1, { duration: dur, easing: ease }));

    const landTime = delay + dur;

    if (mergeStyle === 'impact') {
      flash.value = withDelay(
        landTime,
        withSequence(withTiming(1, { duration: 50 }), withTiming(0, { duration: 120 }))
      );
    } else if (mergeStyle === 'stack-then-compress') {
      merge.value = withDelay(landTime + 180, withTiming(1, { duration: 140 }));
    }

    const totalTime =
      mergeStyle === 'stack-then-compress'
        ? landTime + 360
        : mergeStyle === 'impact'
          ? landTime + 200
          : landTime + 50;

    const timer = setTimeout(() => {
      if (mounted.current) onLanded();
    }, totalTime);

    return () => {
      mounted.current = false;
      clearTimeout(timer);
    };
  }, []);

  const dropTargetY =
    mergeStyle === 'stack-then-compress'
      ? FORMING_BLOCK_TOP_Y - BLOCK_SIZE - STACK_GAP
      : FORMING_BLOCK_TOP_Y;

  const ghostStyle = useAnimatedStyle(() => {
    const baseY = interpolate(drop.value, [0, 1], [GHOST_START_Y, dropTargetY]);
    const mergeOffset =
      mergeStyle === 'stack-then-compress' ? merge.value * (BLOCK_SIZE + STACK_GAP) : 0;

    let opacity: number;
    if (mergeStyle === 'phase-through') {
      opacity = interpolate(drop.value, [0, 0.05, 0.65, 1], [0, 0.3, 0.3, 0]);
    } else if (mergeStyle === 'stack-then-compress') {
      opacity = interpolate(drop.value, [0, 0.05], [0, 0.3]) * (1 - merge.value);
    } else {
      opacity = interpolate(drop.value, [0, 0.05, 0.9, 1], [0, 0.3, 0.3, 0.3]);
      opacity *= 1 - flash.value;
    }

    const rotation =
      enableRotation && !isFinal ? interpolate(drop.value, [0, 0.3, 0.8, 1], [0, 2.5, -1, 0]) : 0;

    return {
      opacity: Math.max(0, opacity),
      transform: [{ translateY: baseY + mergeOffset }, { rotate: `${rotation}deg` }],
    };
  });

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: SIDE_PAD,
          right: SIDE_PAD,
          height: BLOCK_SIZE,
          backgroundColor: color,
          borderRadius: 4,
        },
        ghostStyle,
      ]}
    />
  );
}

// ── Forming block display (color representation) ────────────────────

function FormingBlockContent({
  totalMembers,
  completionOrder,
  memberColorMap,
  colorStyle,
}: {
  totalMembers: number;
  completionOrder: string[];
  memberColorMap: Map<string, string>;
  colorStyle: ColorStyle;
}) {
  const colors = completionOrder.map((id) => memberColorMap.get(id)).filter(Boolean) as string[];

  if (colors.length === 0) return null;

  if (colorStyle === 'blended') {
    return (
      <View
        style={{
          height: BLOCK_SIZE,
          backgroundColor: blendColors(colors),
          borderRadius: 4,
        }}
      />
    );
  }

  if (colorStyle === 'vertical-stripes') {
    return (
      <View
        style={{
          height: BLOCK_SIZE,
          flexDirection: 'row',
          borderRadius: 4,
          overflow: 'hidden',
        }}
      >
        {Array.from({ length: totalMembers }, (_, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              backgroundColor: i < colors.length ? colors[i] : 'transparent',
            }}
          />
        ))}
      </View>
    );
  }

  // horizontal-layers: bottom-to-top via column-reverse
  return (
    <View
      style={{
        height: BLOCK_SIZE,
        flexDirection: 'column-reverse',
        borderRadius: 4,
        overflow: 'hidden',
      }}
    >
      {Array.from({ length: totalMembers }, (_, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            backgroundColor: i < colors.length ? colors[i] : 'transparent',
          }}
        />
      ))}
    </View>
  );
}

// ── Collapsing block (per-block collapse animation) ─────────────────

function CollapsingBlock({
  children,
  collapseStyle,
  progress,
  index,
  total,
}: {
  children: React.ReactNode;
  collapseStyle: CollapseStyle;
  progress: SharedValue<number>;
  index: number;
  total: number;
}) {
  const dir = index % 2 === 0 ? 1 : -1;
  const xSeed = Math.sin(index * 7.3 + 1.1) * 20 + 10;
  const staggerStart = total > 1 ? (index / (total - 1)) * 0.4 : 0;
  const pivotDist = (total - 1 - index) * (BLOCK_SIZE + STACK_GAP);
  const sinkDist = pivotDist * 0.8;
  const shatterAngle =
    total > 1 ? (index / (total - 1)) * Math.PI * 2 + Math.sin(index * 2.7) * 0.5 : 0;
  const shatterDist = 60 + Math.abs(Math.sin(index * 4.3)) * 40;

  const animStyle = useAnimatedStyle(() => {
    const p = progress.value;
    if (p === 0) return {};

    if (collapseStyle === 'crumble') {
      const localP = Math.max(0, Math.min(1, (p - staggerStart) / Math.max(0.01, 0.6)));
      return {
        opacity: 1 - localP,
        transform: [
          { translateX: dir * localP * xSeed },
          { rotate: `${dir * localP * 12}deg` },
          { scale: 1 - localP * 0.4 },
        ],
      };
    }

    if (collapseStyle === 'topple') {
      const angle = p * 55;
      const rad = (angle * Math.PI) / 180;
      return {
        opacity: interpolate(p, [0.7, 1], [1, 0]),
        transform: [
          { translateX: pivotDist * Math.sin(rad) * 0.5 },
          { translateY: pivotDist * (1 - Math.cos(rad)) * 0.3 },
          { rotate: `${angle}deg` },
        ],
      };
    }

    if (collapseStyle === 'sink') {
      return {
        opacity: interpolate(p, [0.6, 1], [1, 0.2]),
        transform: [
          { translateY: p * sinkDist },
          { scaleY: interpolate(p, [0, 0.5, 1], [1, 0.6, 0.1]) },
        ],
      };
    }

    if (collapseStyle === 'shatter') {
      return {
        opacity: interpolate(p, [0.2, 0.8, 1], [1, 0.5, 0]),
        transform: [
          { translateX: p * Math.cos(shatterAngle) * shatterDist },
          { translateY: p * Math.sin(shatterAngle) * shatterDist },
          { rotate: `${dir * p * 180}deg` },
          { scale: interpolate(p, [0, 0.5, 1], [1, 0.8, 0.2]) },
        ],
      };
    }

    // fade-wobble
    const wobble = Math.sin(p * Math.PI * 4) * (1 - p) * 8;
    return {
      opacity: interpolate(p, [0, 0.8, 1], [1, 0.3, 0]),
      transform: [{ translateX: wobble }, { translateY: p * 30 }],
    };
  });

  return <Animated.View style={animStyle}>{children}</Animated.View>;
}

// ── Impact effects ──────────────────────────────────────────────────

function ShockwaveRing({ shouldFire }: { shouldFire: boolean }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (shouldFire) {
      progress.value = 0;
      progress.value = withTiming(1, {
        duration: 400,
        easing: Easing.out(Easing.cubic),
      });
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
          left: SIDE_PAD - 10,
          right: SIDE_PAD - 10,
          top: FORMING_BLOCK_TOP_Y + BLOCK_SIZE - 6,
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

const PARTICLE_SPECS = [
  { xOffset: -30, delay: 0 },
  { xOffset: 30, delay: 20 },
  { xOffset: -18, delay: 40 },
  { xOffset: 22, delay: 30 },
  { xOffset: -40, delay: 60 },
  { xOffset: 36, delay: 50 },
];

function ImpactParticle({
  shouldFire,
  xOffset,
  delay,
  color,
}: {
  shouldFire: boolean;
  xOffset: number;
  delay: number;
  color: string;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (shouldFire) {
      progress.value = 0;
      progress.value = withDelay(
        delay,
        withTiming(1, { duration: 350, easing: Easing.out(Easing.cubic) })
      );
    }
  }, [shouldFire, progress, delay]);

  const pStyle = useAnimatedStyle(() => ({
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
          top: FORMING_BLOCK_TOP_Y + BLOCK_SIZE / 2,
          marginLeft: -3,
          width: 6,
          height: 6,
          borderRadius: 3,
          backgroundColor: color,
        },
        pStyle,
      ]}
    />
  );
}

// ── Main component ──────────────────────────────────────────────────

export function DropMergeDemo({
  members,
  periodStatus,
  mergeStyle,
  colorStyle,
  effects,
  collapseStyle,
  partialBlockBehavior,
  shieldConsumed = false,
  wobbleProgress = 0.5,
}: DropMergeProps) {
  const colorScheme = useColorScheme() ?? 'light';

  const counted = useMemo(() => members.filter((m) => m.standing !== 'excluded'), [members]);
  const metCount = useMemo(() => counted.filter((m) => m.standing === 'met').length, [counted]);
  const allMet = counted.length > 0 && metCount === counted.length;
  const isWobbling = periodStatus === 'wobbling';
  const isSurvived = periodStatus === 'survived';
  const isCollapsing = periodStatus === 'collapsed';

  const memberColorMap = useMemo(() => {
    const map = new Map<string, string>();
    counted.forEach((m) => map.set(m.membershipId, m.color));
    return map;
  }, [counted]);

  // State
  const [activeDrops, setActiveDrops] = useState<ActiveDrop[]>([]);
  const [completionOrder, setCompletionOrder] = useState<string[]>([]);
  const [finalEffects, setFinalEffects] = useState(false);
  const prevStandings = useRef(new Map<string, string>());

  // Forming block opacity: 25% at 1/N → 100% at N/N
  const formingOpacity = useMemo(() => {
    if (metCount === 0) return 0;
    if (counted.length <= 1) return 1;
    return 0.25 + 0.75 * ((metCount - 1) / (counted.length - 1));
  }, [metCount, counted.length]);

  // Shared values
  const collapseP = useSharedValue(0);
  const partialP = useSharedValue(0);
  const zeroP = useSharedValue(0); // never animated — used for non-participating blocks
  const solidifyScale = useSharedValue(1);
  const solidifyFlash = useSharedValue(0);
  const shakeV = useSharedValue(0);
  const wobbleX = useSharedValue(0);
  const wobbleR = useSharedValue(0);
  const shimmerV = useSharedValue(0);

  // Detect member transitions
  const standingsKey = counted.map((m) => `${m.membershipId}:${m.standing}`).join(',');

  useEffect(() => {
    const prev = prevStandings.current;
    const newlyMet: { id: string; color: string }[] = [];
    const newlyUnmet: string[] = [];

    for (const member of counted) {
      const ps = prev.get(member.membershipId);
      if (member.standing === 'met' && ps === 'short') {
        newlyMet.push({ id: member.membershipId, color: member.color });
      } else if (member.standing === 'short' && ps === 'met') {
        newlyUnmet.push(member.membershipId);
      }
    }

    for (const member of counted) {
      prev.set(member.membershipId, member.standing);
    }

    if (newlyUnmet.length > 0) {
      setCompletionOrder((o) => o.filter((id) => !newlyUnmet.includes(id)));
      setActiveDrops((d) => d.filter((x) => !newlyUnmet.includes(x.memberId)));
      setFinalEffects(false);
    }

    if (newlyMet.length > 0 && periodStatus === 'open') {
      const allMetAfter = counted.every((m) => m.standing === 'met');
      const drops: ActiveDrop[] = newlyMet.map((m, i) => ({
        memberId: m.id,
        color: m.color,
        delay: i * 150,
        isFinal: allMetAfter && i === newlyMet.length - 1,
      }));
      setActiveDrops((d) => [...d, ...drops]);
      setCompletionOrder((o) => [...o, ...newlyMet.map((m) => m.id)]);
    }
  }, [standingsKey]);

  // Reset on status change
  useEffect(() => {
    if (periodStatus === 'open') {
      setActiveDrops([]);
      setCompletionOrder([]);
      setFinalEffects(false);
      prevStandings.current.clear();
      collapseP.value = 0;
      partialP.value = 0;
      solidifyScale.value = 1;
      solidifyFlash.value = 0;
      shakeV.value = 0;
      shimmerV.value = 0;
      cancelAnimation(wobbleX);
      cancelAnimation(wobbleR);
      wobbleX.value = 0;
      wobbleR.value = 0;
    }
  }, [periodStatus]);

  // Wobble
  useEffect(() => {
    if (isWobbling) {
      const i = wobbleProgress;
      const maxT = 1 + i * 5;
      const maxR = 0.5 + i * 3;
      const speed = Math.max(80, 300 - i * 220);

      wobbleX.value = withRepeat(
        withSequence(
          withTiming(maxT, { duration: speed, easing: Easing.inOut(Easing.sin) }),
          withTiming(-maxT, { duration: speed, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        false
      );
      wobbleR.value = withRepeat(
        withSequence(
          withTiming(maxR, {
            duration: speed * 1.3,
            easing: Easing.inOut(Easing.sin),
          }),
          withTiming(-maxR, {
            duration: speed * 1.3,
            easing: Easing.inOut(Easing.sin),
          })
        ),
        -1,
        false
      );
    } else {
      cancelAnimation(wobbleX);
      cancelAnimation(wobbleR);
      wobbleX.value = withTiming(0, { duration: 200 });
      wobbleR.value = withTiming(0, { duration: 200 });
    }
  }, [isWobbling, wobbleProgress]);

  // Collapse
  useEffect(() => {
    if (!isCollapsing) return;

    cancelAnimation(wobbleX);
    cancelAnimation(wobbleR);
    wobbleX.value = withTiming(0, { duration: 100 });
    wobbleR.value = withTiming(0, { duration: 100 });

    const hasForming = metCount > 0;

    if (hasForming && partialBlockBehavior === 'rejects') {
      partialP.value = 0;
      partialP.value = withTiming(1, {
        duration: 300,
        easing: Easing.in(Easing.cubic),
      });
      collapseP.value = 0;
      collapseP.value = withDelay(
        300,
        withTiming(1, { duration: 600, easing: Easing.in(Easing.cubic) })
      );
    } else if (hasForming && partialBlockBehavior === 'dissolves') {
      partialP.value = 0;
      partialP.value = withTiming(1, {
        duration: 400,
        easing: Easing.out(Easing.cubic),
      });
      collapseP.value = 0;
      collapseP.value = withDelay(
        400,
        withTiming(1, { duration: 600, easing: Easing.in(Easing.cubic) })
      );
    } else {
      collapseP.value = 0;
      collapseP.value = withTiming(1, {
        duration: 600,
        easing: Easing.in(Easing.cubic),
      });
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  }, [isCollapsing]);

  // Shield-consumed solidification
  useEffect(() => {
    if (isSurvived && shieldConsumed && !allMet && metCount > 0) {
      shimmerV.value = 0;
      shimmerV.value = withSequence(
        withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) }),
        withTiming(0.4, { duration: 500, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 600, easing: Easing.out(Easing.cubic) })
      );
      solidifyScale.value = 1;
      solidifyScale.value = withSequence(
        withTiming(1.04, { duration: 200 }),
        withSpring(1, { damping: 12, stiffness: 180 })
      );
    }
  }, [isSurvived, shieldConsumed, allMet, metCount]);

  // Handle ghost block landing
  const handleDropLanded = useCallback(
    (memberId: string, isFinal: boolean) => {
      setActiveDrops((d) => d.filter((x) => x.memberId !== memberId));

      if (isFinal && !finalEffects) {
        setFinalEffects(true);

        if (effects.shake) {
          shakeV.value = 0;
          shakeV.value = withSequence(
            withTiming(1, { duration: 50 }),
            withTiming(-0.6, { duration: 50 }),
            withTiming(0.3, { duration: 50 }),
            withTiming(-0.15, { duration: 50 }),
            withTiming(0, { duration: 60 })
          );
        }

        solidifyFlash.value = 0;
        solidifyFlash.value = withSequence(
          withTiming(1, { duration: 80 }),
          withTiming(0, { duration: 300, easing: Easing.out(Easing.cubic) })
        );
        solidifyScale.value = 1;
        solidifyScale.value = withSequence(
          withTiming(1.08, { duration: 80 }),
          withSpring(1, { damping: 10, stiffness: 200 })
        );

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    },
    [effects.shake, finalEffects]
  );

  // ── Animated styles ──

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: shakeV.value * 4 }],
  }));

  const wobbleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: wobbleX.value }, { rotate: `${wobbleR.value}deg` }],
  }));

  const formingSolidifyStyle = useAnimatedStyle(() => ({
    opacity: finalEffects ? 1 : formingOpacity,
    transform: [{ scale: solidifyScale.value }],
  }));

  const flashOverlayStyle = useAnimatedStyle(() => ({
    opacity: solidifyFlash.value * 0.5,
  }));

  const shimmerStyle = useAnimatedStyle(() => ({
    opacity: shimmerV.value * 0.6,
  }));

  const partialBlockStyle = useAnimatedStyle(() => {
    const p = partialP.value;
    if (p === 0) return {};

    if (partialBlockBehavior === 'rejects') {
      return {
        opacity: 1 - p,
        transform: [
          { translateX: Math.sin(p * Math.PI * 6) * (1 - p) * 10 },
          { scale: interpolate(p, [0, 0.5, 1], [1, 1.05, 0.7]) },
          { rotate: `${p * 8}deg` },
        ],
      };
    }

    // dissolves
    return {
      opacity: 1 - p,
      transform: [{ translateY: p * -10 }],
    };
  });

  // ── Render ──

  const outerBorder = colorScheme === 'dark' ? 'rgba(148,163,184,0.3)' : 'rgba(100,116,139,0.25)';
  const existingColor = colorScheme === 'dark' ? '#475569' : '#94A3B8';
  const foundationColor = colorScheme === 'dark' ? '#475569' : '#94A3B8';

  const existingBlocks = Array.from({ length: NUM_EXISTING }, (_, i) => i);
  const totalCollapseBlocks = NUM_EXISTING + (metCount > 0 ? 1 : 0);

  const metColors = useMemo(
    () => completionOrder.map((id) => memberColorMap.get(id)).filter(Boolean) as string[],
    [completionOrder, memberColorMap]
  );
  const particleColor = blendColors(metColors) || '#3B82F6';

  return (
    <View
      style={{
        height: TOWER_HEIGHT,
        position: 'relative',
        borderWidth: 1,
        borderColor: outerBorder,
        borderRadius: 4,
        overflow: 'hidden',
      }}
    >
      <Animated.View style={shakeStyle}>
        {/* Foundation */}
        <View
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: 3,
            backgroundColor: foundationColor,
            borderRadius: 1,
          }}
        />

        {/* Block stack */}
        <View
          style={{
            position: 'absolute',
            bottom: FOUNDATION_PAD,
            left: SIDE_PAD,
            right: SIDE_PAD,
            gap: STACK_GAP,
          }}
        >
          {existingBlocks.map((i) => (
            <CollapsingBlock
              key={`e-${i}`}
              collapseStyle={collapseStyle}
              progress={collapseP}
              index={i}
              total={totalCollapseBlocks}
            >
              <View
                style={{
                  height: BLOCK_SIZE,
                  backgroundColor: existingColor,
                  borderRadius: 4,
                  opacity: 0.7 - i * 0.12,
                }}
              />
            </CollapsingBlock>
          ))}

          {/* Forming block */}
          {metCount > 0 && (
            <CollapsingBlock
              collapseStyle={collapseStyle}
              progress={partialBlockBehavior === 'participates' ? collapseP : zeroP}
              index={NUM_EXISTING}
              total={totalCollapseBlocks}
            >
              <Animated.View
                style={partialBlockBehavior !== 'participates' ? partialBlockStyle : undefined}
              >
                <Animated.View style={wobbleStyle}>
                  <Animated.View style={formingSolidifyStyle}>
                    <View style={{ position: 'relative' }}>
                      <FormingBlockContent
                        totalMembers={counted.length}
                        completionOrder={completionOrder}
                        memberColorMap={memberColorMap}
                        colorStyle={colorStyle}
                      />
                      <Animated.View
                        style={[
                          {
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            backgroundColor: 'white',
                            borderRadius: 4,
                          },
                          flashOverlayStyle,
                        ]}
                      />
                      <Animated.View
                        style={[
                          {
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            backgroundColor: '#F59E0B',
                            borderRadius: 4,
                          },
                          shimmerStyle,
                        ]}
                      />
                    </View>
                  </Animated.View>
                </Animated.View>
              </Animated.View>
            </CollapsingBlock>
          )}
        </View>
      </Animated.View>

      {/* Ghost blocks */}
      {activeDrops.map((drop) => (
        <GhostBlock
          key={`ghost-${drop.memberId}`}
          color={drop.color}
          delay={drop.delay}
          isFinal={drop.isFinal}
          mergeStyle={mergeStyle}
          enableRotation={effects.rotation}
          onLanded={() => handleDropLanded(drop.memberId, drop.isFinal)}
        />
      ))}

      {/* Shockwave */}
      {effects.shockwave && finalEffects && <ShockwaveRing shouldFire={finalEffects} />}

      {/* Particles */}
      {effects.particles && finalEffects && (
        <View
          style={{
            position: 'absolute',
            left: SIDE_PAD,
            right: SIDE_PAD,
            top: 0,
            bottom: 0,
          }}
        >
          {PARTICLE_SPECS.map((p, i) => (
            <ImpactParticle
              key={i}
              shouldFire={finalEffects}
              xOffset={p.xOffset}
              delay={p.delay}
              color={particleColor}
            />
          ))}
        </View>
      )}
    </View>
  );
}
