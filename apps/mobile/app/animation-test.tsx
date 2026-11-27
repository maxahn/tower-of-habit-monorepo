import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Switch, View } from 'react-native';
import { BlockDropDemo } from '~/components/forming-block-drop';
import {
  DropMergeDemo,
  type MergeStyle,
  type ColorStyle,
  type CollapseStyle,
  type PartialBlockBehavior,
} from '~/components/forming-block-drop-merge';
import { EmberBlock } from '~/components/forming-block-ember';
import { GravityWellBlock } from '~/components/forming-block-gravity';
import { MoltenPourBlock } from '~/components/forming-block-pour';
import { ScaffoldBlock } from '~/components/forming-block-scaffold';
import { FormingBlock, type FormingMember } from '~/components/forming-block';
import { TowerVisual } from '~/components/tower-visual';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Separator } from '~/components/ui/separator';
import { Text } from '~/components/ui/text';
import { blendColors } from '~/lib/member-colors';
import { useColorScheme } from '~/lib/use-color-scheme';

const PALETTE = ['#F97066', '#36B5A0', '#8B7CF6', '#F59E0B', '#EC4899', '#06B6D4'] as const;

const MOCK_MEMBERS: { id: string; name: string; color: string }[] = [
  { id: '1', name: 'You', color: PALETTE[0]! },
  { id: '2', name: 'Alice', color: PALETTE[1]! },
  { id: '3', name: 'Bob', color: PALETTE[2]! },
  { id: '4', name: 'Carol', color: PALETTE[3]! },
  { id: '5', name: 'Dave', color: PALETTE[4]! },
  { id: '6', name: 'Eve', color: PALETTE[5]! },
];

type PeriodStatus = 'open' | 'wobbling' | 'survived' | 'collapsed';

const CONCEPTS = [
  {
    key: 'drop-merge',
    label: 'Drop Merge',
    desc: 'Per-member blocks drop and merge together',
  },
  {
    key: 'block-drop',
    label: 'Block Drop',
    desc: 'Block falls from sky, lands with impact + shockwave',
  },
  { key: 'layer-cake', label: 'Layer Cake', desc: 'Colored stripes slide in per member' },
  { key: 'gravity-well', label: 'Gravity Well', desc: 'Orbs hover, then slam down together' },
  { key: 'molten-pour', label: 'Molten Pour', desc: 'Liquid fills a mold, then cools' },
  { key: 'scaffold', label: 'Scaffold', desc: 'Faces fill in, then solidify' },
  { key: 'ember', label: 'Ember', desc: 'Dim ember glows brighter, then ignites' },
] as const;

type ConceptKey = (typeof CONCEPTS)[number]['key'];

// ── Picker helper ───────────────────────────────────────────────────

function OptionRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View className="gap-1">
      <Text variant="small" className="font-semibold text-muted-foreground">
        {label}
      </Text>
      <View className="flex-row flex-wrap gap-1.5">
        {options.map((opt) => (
          <Button
            key={opt.value}
            variant={value === opt.value ? 'default' : 'outline'}
            size="sm"
            onPress={() => onChange(opt.value)}
          >
            <Text>{opt.label}</Text>
          </Button>
        ))}
      </View>
    </View>
  );
}

function ToggleChip({
  label,
  enabled,
  onToggle,
}: {
  label: string;
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      className={`rounded-full px-3 py-1 ${enabled ? 'bg-primary' : 'bg-muted'}`}
      onPress={onToggle}
    >
      <Text
        className={`text-xs font-semibold ${enabled ? 'text-primary-foreground' : 'text-muted-foreground'}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

// ── Main screen ─────────────────────────────────────────────────────

export default function AnimationTestScreen() {
  if (!__DEV__) return <Redirect href="/habits" />;

  const { colorScheme, toggleColorScheme } = useColorScheme();

  // Core state
  const [concept, setConcept] = useState<ConceptKey>('drop-merge');
  const [memberCount, setMemberCount] = useState(3);
  const [metSet, setMetSet] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<PeriodStatus>('open');
  const [towerHeight, setTowerHeight] = useState(5);

  // Drop-merge config
  const [mergeStyle, setMergeStyle] = useState<MergeStyle>('impact');
  const [colorStyle, setColorStyle] = useState<ColorStyle>('vertical-stripes');
  const [collapseStyle, setCollapseStyle] = useState<CollapseStyle>('crumble');
  const [partialBlock, setPartialBlock] = useState<PartialBlockBehavior>('participates');
  const [shockwave, setShockwave] = useState(true);
  const [particles, setParticles] = useState(true);
  const [shake, setShake] = useState(true);
  const [rotation, setRotation] = useState(false);
  const [shieldConsumed, setShieldConsumed] = useState(false);
  const [wobbleProg, setWobbleProg] = useState(0.5);

  const activeMembers = MOCK_MEMBERS.slice(0, memberCount);

  const formingMembers: FormingMember[] = activeMembers.map((m) => ({
    membershipId: m.id,
    color: m.color,
    standing: metSet.has(m.id) ? 'met' : 'short',
  }));

  const metColors = activeMembers.filter((m) => metSet.has(m.id)).map((m) => m.color);
  const blended = blendColors(metColors);

  function toggleMember(id: string) {
    setMetSet((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    if (status !== 'open') setStatus('open');
  }

  function resetAll() {
    setMetSet(new Set());
    setStatus('open');
  }

  function triggerSurvived() {
    const all = new Set(activeMembers.map((m) => m.id));
    setMetSet(all);
    setTimeout(() => setStatus('survived'), 300);
  }

  function triggerCollapsed() {
    setStatus('collapsed');
  }

  function toggleWobble() {
    setStatus((s) => (s === 'wobbling' ? 'open' : 'wobbling'));
  }

  const isDropMerge = concept === 'drop-merge';

  function renderConcept() {
    const props = { members: formingMembers, periodStatus: status };
    switch (concept) {
      case 'drop-merge':
        return (
          <DropMergeDemo
            {...props}
            mergeStyle={mergeStyle}
            colorStyle={colorStyle}
            effects={{ shockwave, particles, shake, rotation }}
            collapseStyle={collapseStyle}
            partialBlockBehavior={partialBlock}
            shieldConsumed={shieldConsumed}
            wobbleProgress={wobbleProg}
          />
        );
      case 'block-drop':
        return <BlockDropDemo {...props} />;
      case 'layer-cake':
        return <FormingBlock {...props} />;
      case 'gravity-well':
        return <GravityWellBlock {...props} />;
      case 'molten-pour':
        return <MoltenPourBlock {...props} />;
      case 'scaffold':
        return <ScaffoldBlock {...props} />;
      case 'ember':
        return <EmberBlock {...props} />;
    }
  }

  const currentConcept = CONCEPTS.find((c) => c.key === concept)!;

  return (
    <ScrollView className="flex-1 bg-background">
      <View className="gap-6 p-6">
        {/* Header */}
        <View className="flex-row items-center justify-between">
          <View>
            <Pressable onPress={() => router.back()}>
              <Text className="text-sm text-primary">Back</Text>
            </Pressable>
            <Text variant="h3" className="mt-1">
              Animation Test
            </Text>
          </View>
          <Button variant="outline" size="sm" onPress={toggleColorScheme}>
            <Text>{colorScheme === 'dark' ? 'Light' : 'Dark'}</Text>
          </Button>
        </View>

        {/* Concept picker */}
        <Card>
          <CardHeader>
            <CardTitle>Animation Concept</CardTitle>
          </CardHeader>
          <CardContent>
            <View className="gap-2">
              {CONCEPTS.map((c) => (
                <Pressable
                  key={c.key}
                  className={`rounded-lg border p-3 ${concept === c.key ? 'border-primary bg-primary/5' : 'border-border'}`}
                  onPress={() => {
                    setConcept(c.key);
                    resetAll();
                  }}
                >
                  <Text
                    className={`text-sm font-semibold ${concept === c.key ? 'text-primary' : 'text-foreground'}`}
                  >
                    {c.label}
                  </Text>
                  <Text variant="muted" className="mt-0.5 text-xs">
                    {c.desc}
                  </Text>
                </Pressable>
              ))}
            </View>
          </CardContent>
        </Card>

        <Separator />

        {/* Active concept preview */}
        <Card>
          <CardHeader>
            <CardTitle>{currentConcept.label}</CardTitle>
          </CardHeader>
          <CardContent>
            <View className={isDropMerge || concept === 'block-drop' ? '' : 'items-center'}>
              <View className={isDropMerge || concept === 'block-drop' ? '' : 'w-3/5'}>
                {renderConcept()}
              </View>
            </View>

            {/* Member toggles */}
            <View className="mt-4 gap-2">
              <Text variant="small" className="font-semibold text-muted-foreground">
                Tap to toggle completion:
              </Text>
              {activeMembers.map((m) => {
                const isMet = metSet.has(m.id);
                return (
                  <Pressable
                    key={m.id}
                    className="flex-row items-center gap-3 rounded-lg border border-border p-3"
                    onPress={() => toggleMember(m.id)}
                  >
                    <View
                      style={{ backgroundColor: m.color, width: 20, height: 20, borderRadius: 4 }}
                    />
                    <Text className="flex-1 text-foreground">{m.name}</Text>
                    <View
                      className={`rounded-full px-3 py-1 ${isMet ? 'bg-green-100' : 'bg-red-100'}`}
                    >
                      <Text
                        className={`text-xs font-semibold ${isMet ? 'text-green-800' : 'text-red-800'}`}
                      >
                        {isMet ? 'Met' : 'Short'}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Blended color preview */}
            {metColors.length > 0 && (
              <View className="mt-3 flex-row items-center gap-3">
                <Text variant="small" className="text-muted-foreground">
                  Blended:
                </Text>
                <View
                  style={{ backgroundColor: blended, width: 32, height: 20, borderRadius: 4 }}
                />
                <Text variant="small" className="font-mono text-muted-foreground">
                  {blended}
                </Text>
              </View>
            )}
          </CardContent>
        </Card>

        {/* Drop-merge configuration */}
        {isDropMerge && (
          <Card>
            <CardHeader>
              <CardTitle>Drop-Merge Settings</CardTitle>
            </CardHeader>
            <CardContent>
              <View className="gap-4">
                <OptionRow
                  label="Merge style"
                  value={mergeStyle}
                  onChange={setMergeStyle}
                  options={[
                    { value: 'impact', label: 'Impact' },
                    { value: 'phase-through', label: 'Phase-through' },
                    { value: 'stack-then-compress', label: 'Stack+compress' },
                  ]}
                />

                <OptionRow
                  label="Color style"
                  value={colorStyle}
                  onChange={setColorStyle}
                  options={[
                    { value: 'vertical-stripes', label: 'V-stripes' },
                    { value: 'horizontal-layers', label: 'H-layers' },
                    { value: 'blended', label: 'Blended' },
                  ]}
                />

                <View className="gap-1">
                  <Text variant="small" className="font-semibold text-muted-foreground">
                    Impact effects
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    <ToggleChip
                      label="Shockwave"
                      enabled={shockwave}
                      onToggle={() => setShockwave((v) => !v)}
                    />
                    <ToggleChip
                      label="Particles"
                      enabled={particles}
                      onToggle={() => setParticles((v) => !v)}
                    />
                    <ToggleChip
                      label="Shake"
                      enabled={shake}
                      onToggle={() => setShake((v) => !v)}
                    />
                    <ToggleChip
                      label="Rotation"
                      enabled={rotation}
                      onToggle={() => setRotation((v) => !v)}
                    />
                  </View>
                </View>
              </View>
            </CardContent>
          </Card>
        )}

        {/* Collapse configuration */}
        {isDropMerge && (
          <Card>
            <CardHeader>
              <CardTitle>Collapse Settings</CardTitle>
            </CardHeader>
            <CardContent>
              <View className="gap-4">
                <OptionRow
                  label="Collapse style"
                  value={collapseStyle}
                  onChange={setCollapseStyle}
                  options={[
                    { value: 'crumble', label: 'Crumble' },
                    { value: 'topple', label: 'Topple' },
                    { value: 'sink', label: 'Sink' },
                    { value: 'shatter', label: 'Shatter' },
                    { value: 'fade-wobble', label: 'Fade-wobble' },
                  ]}
                />

                <OptionRow
                  label="Partial block on collapse"
                  value={partialBlock}
                  onChange={setPartialBlock}
                  options={[
                    { value: 'participates', label: 'Participates' },
                    { value: 'rejects', label: 'Rejects' },
                    { value: 'dissolves', label: 'Dissolves' },
                  ]}
                />
              </View>
            </CardContent>
          </Card>
        )}

        {/* Wobble & shield */}
        {isDropMerge && (
          <Card>
            <CardHeader>
              <CardTitle>Wobble & Shield</CardTitle>
            </CardHeader>
            <CardContent>
              <View className="gap-4">
                <OptionRow
                  label="Wobble intensity"
                  value={String(wobbleProg)}
                  onChange={(v) => setWobbleProg(Number(v))}
                  options={[
                    { value: '0.25', label: 'Low' },
                    { value: '0.5', label: 'Medium' },
                    { value: '0.75', label: 'High' },
                    { value: '1', label: 'Urgent' },
                  ]}
                />

                <View className="flex-row items-center justify-between">
                  <Text variant="small" className="font-semibold text-muted-foreground">
                    Shield consumed (golden shimmer)
                  </Text>
                  <Switch value={shieldConsumed} onValueChange={setShieldConsumed} />
                </View>
              </View>
            </CardContent>
          </Card>
        )}

        {/* Controls */}
        <Card>
          <CardHeader>
            <CardTitle>Controls</CardTitle>
          </CardHeader>
          <CardContent>
            <View className="gap-3">
              {/* Member count */}
              <View className="gap-1">
                <Text variant="small" className="font-semibold text-muted-foreground">
                  Members
                </Text>
                <View className="flex-row gap-2">
                  {[2, 3, 4, 5, 6].map((n) => (
                    <Button
                      key={n}
                      variant={memberCount === n ? 'default' : 'outline'}
                      size="sm"
                      onPress={() => {
                        setMemberCount(n);
                        setMetSet(new Set());
                        setStatus('open');
                      }}
                    >
                      <Text>{n}</Text>
                    </Button>
                  ))}
                </View>
              </View>

              {/* Status */}
              <View className="gap-1">
                <Text variant="small" className="font-semibold text-muted-foreground">
                  Period status: {status}
                </Text>
              </View>

              {/* Actions */}
              <View className="flex-row flex-wrap gap-2">
                <Button variant="outline" size="sm" onPress={resetAll}>
                  <Text>Reset</Text>
                </Button>
                <Button size="sm" onPress={triggerSurvived} className="bg-green-600">
                  <Text className="text-white">Survive</Text>
                </Button>
                <Button size="sm" onPress={triggerCollapsed} className="bg-red-600">
                  <Text className="text-white">Collapse</Text>
                </Button>
                {isDropMerge && (
                  <Button
                    size="sm"
                    onPress={toggleWobble}
                    className={status === 'wobbling' ? 'bg-amber-600' : 'bg-amber-400'}
                  >
                    <Text className="text-white">
                      {status === 'wobbling' ? 'Stop Wobble' : 'Wobble'}
                    </Text>
                  </Button>
                )}
              </View>
            </View>
          </CardContent>
        </Card>

        <Separator />

        {/* Full tower visual (layer-cake only since it's wired into TowerVisual) */}
        {concept === 'layer-cake' && (
          <Card>
            <CardHeader>
              <View className="flex-row items-center justify-between">
                <CardTitle>Full Tower</CardTitle>
                <View className="flex-row gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onPress={() => setTowerHeight((h) => Math.max(1, h - 1))}
                  >
                    <Text>-</Text>
                  </Button>
                  <Text className="self-center text-sm text-muted-foreground">
                    Height: {towerHeight}
                  </Text>
                  <Button
                    variant="outline"
                    size="sm"
                    onPress={() => setTowerHeight((h) => Math.min(20, h + 1))}
                  >
                    <Text>+</Text>
                  </Button>
                </View>
              </View>
            </CardHeader>
            <CardContent>
              <TowerVisual
                height={towerHeight}
                blocks={[]}
                isCollapsing={status === 'collapsed'}
                formingMembers={formingMembers}
                periodStatus={status}
              />
            </CardContent>
          </Card>
        )}

        {/* Color palette reference */}
        <Card>
          <CardHeader>
            <CardTitle>Color Palette</CardTitle>
          </CardHeader>
          <CardContent>
            <View className="gap-2">
              {PALETTE.map((color, i) => (
                <View key={color} className="flex-row items-center gap-3">
                  <View
                    style={{ backgroundColor: color, width: 24, height: 24, borderRadius: 4 }}
                  />
                  <Text variant="small" className="font-mono text-muted-foreground">
                    {color}
                  </Text>
                  <Text variant="small" className="text-muted-foreground">
                    Member {i + 1}
                  </Text>
                </View>
              ))}
            </View>

            {/* Blend matrix */}
            <View className="mt-4 gap-1">
              <Text variant="small" className="font-semibold text-muted-foreground">
                2-way blends:
              </Text>
              <View className="flex-row flex-wrap gap-2 pt-1">
                {[
                  [0, 1],
                  [0, 2],
                  [1, 2],
                ].map(([a, b]) => {
                  const blend = blendColors([PALETTE[a!]!, PALETTE[b!]!]);
                  return (
                    <View key={`${a}-${b}`} className="flex-row items-center gap-1">
                      <View
                        style={{
                          backgroundColor: PALETTE[a!],
                          width: 12,
                          height: 12,
                          borderRadius: 2,
                        }}
                      />
                      <Text className="text-xs text-muted-foreground">+</Text>
                      <View
                        style={{
                          backgroundColor: PALETTE[b!],
                          width: 12,
                          height: 12,
                          borderRadius: 2,
                        }}
                      />
                      <Text className="text-xs text-muted-foreground">=</Text>
                      <View
                        style={{ backgroundColor: blend, width: 16, height: 16, borderRadius: 3 }}
                      />
                    </View>
                  );
                })}
              </View>
            </View>
          </CardContent>
        </Card>

        <View className="h-12" />
      </View>
    </ScrollView>
  );
}
