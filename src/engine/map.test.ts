import { describe, expect, it } from 'vitest';
import { BRANCH_LAYERS, generateMap } from './map';
import type { GameMap } from './types';

/** Every node id reachable by walking `next` edges forward from the entry node. */
function reachableFromEntry(map: GameMap): Set<string> {
  const entry = map.layers[0][0];
  const seen = new Set<string>([entry]);
  const queue = [entry];
  while (queue.length > 0) {
    const id = queue.shift()!;
    for (const next of map.nodes[id].next) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

describe('generateMap', () => {
  it('same seed gives the same map', () => {
    expect(generateMap(42)).toEqual(generateMap(42));
  });

  it('has a single entry node and a single boss node', () => {
    const [map] = generateMap(1);
    expect(map.layers[0]).toHaveLength(1);
    expect(map.layers[0][0]).toBe('L0N0');
    expect(map.layers.at(-1)).toEqual(['boss']);
    expect(map.nodes.boss.type).toBe('boss');
    expect(map.nodes.boss.next).toEqual([]);
  });

  it('every node is reachable from the entry node, boss included', () => {
    for (let seed = 0; seed < 100; seed++) {
      const [map] = generateMap(seed);
      const reachable = reachableFromEntry(map);
      expect(reachable).toEqual(new Set(Object.keys(map.nodes)));
      expect(reachable.has('boss')).toBe(true);
    }
  });

  it('has a rest node in the back half before boss, for every seed', () => {
    for (let seed = 0; seed < 100; seed++) {
      const [map] = generateMap(seed);
      const backLayers = map.layers.slice(-3, -1).flat(); // last two branching layers, boss excluded
      expect(backLayers.some((id) => map.nodes[id].type === 'rest')).toBe(true);
    }
  });

  it('has no shop or treasure in the layer right before the boss', () => {
    for (let seed = 0; seed < 100; seed++) {
      const [map] = generateMap(seed);
      const lastBranch = map.layers[BRANCH_LAYERS];
      for (const id of lastBranch) {
        expect(['fight', 'elite', 'rest']).toContain(map.nodes[id].type);
      }
    }
  });

  it('fight/elite/boss nodes carry an enemy id; others do not', () => {
    const [map] = generateMap(7);
    for (const node of Object.values(map.nodes)) {
      if (node.type === 'fight' || node.type === 'elite' || node.type === 'boss') {
        expect(node.enemyId).toBeDefined();
      } else {
        expect(node.enemyId).toBeUndefined();
      }
    }
  });
});
