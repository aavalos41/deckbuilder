import type { CSSProperties } from 'react';
import { useLayoutEffect, useRef, useState } from 'react';
import { availableNodes } from '../engine/run';
import type { NodeType, RunState } from '../engine/types';

const ICONS: Record<NodeType, string> = {
  fight: '🗡️', elite: '👹', rest: '🔥', shop: '🏺', treasure: '💰', boss: '👑',
};
const LABELS: Record<NodeType, string> = {
  fight: 'Fight', elite: 'Elite', rest: 'Rest', shop: 'Shop', treasure: 'Treasure', boss: 'Boss',
};

interface LinePoint { x: number; y: number }
interface Line { from: LinePoint; to: LinePoint; state: 'available' | 'visited' | 'locked' }

export function MapView({ run, onChoose }: { run: RunState; onChoose: (nodeId: string) => void }) {
  const available = new Set(availableNodes(run));
  const visited = new Set(run.visited);

  const containerRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [lines, setLines] = useState<Line[]>([]);

  // Every layer uses the same number of fixed-width column slots (the widest layer's count),
  // so a node's x position only depends on its own index within its layer, not on how many
  // nodes are in other layers — columns stay aligned top to bottom instead of each row
  // centering independently.
  const slots = Math.max(1, ...run.map.layers.map((ids) => ids.length));

  // Positions depend on layout (flex-wrap can reflow on resize), so measure the actual DOM
  // after every render/resize rather than computing from a fixed grid.
  useLayoutEffect(() => {
    function measure() {
      const container = containerRef.current;
      if (!container) return;
      const containerBox = container.getBoundingClientRect();
      const next: Line[] = [];
      for (const [id, node] of Object.entries(run.map.nodes)) {
        const fromEl = nodeRefs.current.get(id);
        if (!fromEl) continue;
        const fromBox = fromEl.getBoundingClientRect();
        const from: LinePoint = {
          x: fromBox.left + fromBox.width / 2 - containerBox.left,
          y: fromBox.top + fromBox.height / 2 - containerBox.top,
        };
        for (const toId of node.next) {
          const toEl = nodeRefs.current.get(toId);
          if (!toEl) continue;
          const toBox = toEl.getBoundingClientRect();
          const to: LinePoint = {
            x: toBox.left + toBox.width / 2 - containerBox.left,
            y: toBox.top + toBox.height / 2 - containerBox.top,
          };
          const fromDone = visited.has(id) || id === run.position;
          const toDone = visited.has(toId) || toId === run.position;
          let state: Line['state'] = 'locked';
          if (fromDone && toDone) state = 'visited';
          else if (id === run.position && available.has(toId)) state = 'available';
          next.push({ from, to, state });
        }
      }
      setLines(next);
    }

    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.map, run.position, run.visited.length]);

  return (
    <main className="screen map">
      <h2>Choose your path</h2>
      <p className="muted small">HP {run.player.hp}/{run.player.maxHp}</p>
      <div className="map__layers" ref={containerRef} style={{ '--slots': slots } as CSSProperties}>
        <svg className="map__lines" aria-hidden="true">
          {lines.map((line, i) => (
            <line
              key={i}
              x1={line.from.x}
              y1={line.from.y}
              x2={line.to.x}
              y2={line.to.y}
              className={`map__line map__line--${line.state}`}
            />
          ))}
        </svg>
        {run.map.layers.map((layerIds, i) => {
          const columnOffset = Math.floor((slots - layerIds.length) / 2);
          return (
            <div key={i} className="map__layer">
              {layerIds.map((id, col) => {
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
                    ref={(el) => {
                      if (el) nodeRefs.current.set(id, el);
                      else nodeRefs.current.delete(id);
                    }}
                    className={cls.join(' ')}
                    style={{ gridColumnStart: columnOffset + col + 1 }}
                    disabled={!isAvailable}
                    onClick={() => onChoose(id)}
                  >
                    <span className="map__node-icon" aria-hidden="true">{ICONS[node.type]}</span>
                    {isVisited && <span className="map__node-check" aria-hidden="true">✓</span>}
                    <span className="map__node-label">{LABELS[node.type]}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </main>
  );
}
