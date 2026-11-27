import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { BlockDropDemo } from '~/components/forming-block-drop';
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
];

type PeriodStatus = 'open' | 'wobbling' | 'survived' | 'collapsed';

const CONCEPTS = [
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

export default function AnimationTestScreen() {
  if (!__DEV__) return <Redirect href="/habits" />;

  const { colorScheme, toggleColorScheme } = useColorScheme();
  const [concept, setConcept] = useState<ConceptKey>('block-drop');
  const [memberCount, setMemberCount] = useState(2);
  const [metSet, setMetSet] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<PeriodStatus>('open');
  const [towerHeight, setTowerHeight] = useState(5);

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

  function renderConcept() {
    const props = { members: formingMembers, periodStatus: status };
    switch (concept) {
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
            <View className={concept === 'block-drop' ? '' : 'items-center'}>
              <View className={concept === 'block-drop' ? '' : 'w-3/5'}>{renderConcept()}</View>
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
                  {[2, 3].map((n) => (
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
