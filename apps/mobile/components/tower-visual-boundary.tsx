import type { BaseBlockResponse } from '@tower-of-habit/shared';
import type { FormingMember } from '~/components/forming-block';
import { TowerVisual } from '~/components/tower-visual';

export interface TowerVisualBoundaryProps {
  height: number;
  blocks: BaseBlockResponse[];
  isCollapsing: boolean;
  formingMembers?: FormingMember[];
  periodStatus?: 'open' | 'wobbling' | 'survived' | 'collapsed';
}

export function TowerVisualBoundary(props: TowerVisualBoundaryProps) {
  return <TowerVisual {...props} />;
}
