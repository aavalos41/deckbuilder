import { availableNodes } from '../engine/run';
import type { NodeType, RunState } from '../engine/types';

const ICONS: Record<NodeType, string> = {
  fight: '🗡️', elite: '👹', rest: '🔥', shop: '🛒', treasure: '💰', boss: '👑',
};
const LABELS: Record<NodeType, string> = {
  fight: 'Fight', elite: 'Elite', rest: 'Rest', shop: 'Shop', treasure: 'Treasure', boss: 'Boss',
};

export function MapView({ run, onChoose }: { run: RunState; onChoose: (nodeId: string) => void }) {
  const available = new Set(availableNodes(run));
  const visited = new Set(run.visited);

  return (
    <main className="screen map">
      <h2>Choose your path</h2>
      <p className="muted small">HP {run.player.hp}/{run.player.maxHp}</p>
      <div className="map__layers">
        {run.map.layers.map((layerIds, i) => (
          <div key={i} className="map__layer">
            {layerIds.map((id) => {
              const node = run.map.nodes[id];
              const isAvailable = available.has(id);
              const isCurrent = id === run.position;
              const isVisited = visited.has(id) && !isCurrent;
              const cls = ['map__node'];
              if (isCurrent) cls.push('map__node--current');
              else if (isAvailable) cls.push('map__node--available');
              else if (isVisited) cls.push('map__node--visited');
              else cls.push('map__node--locked');
              return (
                <button
                  key={id}
                  className={cls.join(' ')}
                  disabled={!isAvailable}
                  onClick={() => onChoose(id)}
                >
                  <span className="map__node-icon" aria-hidden="true">{ICONS[node.type]}</span>
                  <span className="map__node-label">{LABELS[node.type]}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </main>
  );
}
