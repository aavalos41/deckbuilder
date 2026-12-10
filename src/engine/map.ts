// Branching run map: generated once per run, then walked node by node (see chooseNode in run.ts).
import { BOSS_ID, ENCOUNTER_TIERS } from '../data/enemies';
import { randomInt, weightedIndex } from './rng';
import type { GameMap, MapNode, NodeType } from './types';

/** Branching layers between the entry node and the boss. */
export const BRANCH_LAYERS = 6;
const MIN_NODES = 2;
const MAX_NODES = 4;
const REST_HEAL_LAYERS = 2; // a rest node is guaranteed somewhere in the last this-many branching layers

// Weight 0 entries exist only so the Record covers every NodeType.
const MIDDLE_WEIGHTS: Record<NodeType, number> = { fight: 50, elite: 15, treasure: 15, shop: 10, rest: 10, boss: 0 };
// The layer right before the boss: no shop/treasure, so the run ends on something you fight or recover from.
const FINAL_WEIGHTS: Record<NodeType, number> = { fight: 55, elite: 25, rest: 20, treasure: 0, shop: 0, boss: 0 };

function pickEnemy(pool: readonly string[], seed: number): [string, number] {
  const [i, next] = randomInt(seed, pool.length);
  return [pool[i], next];
}

function pickType(weights: Record<NodeType, number>, seed: number): [NodeType, number] {
  const types = Object.keys(weights) as NodeType[];
  const [i, next] = weightedIndex(types.map((t) => weights[t]), seed);
  return [types[i], next];
}

/** Difficulty tier (an ENCOUNTER_TIERS index) for a branching layer, scaling with depth. */
function tierForLayer(layer: number): readonly string[] {
  const i = Math.min(ENCOUNTER_TIERS.length - 1, Math.floor((layer * ENCOUNTER_TIERS.length) / (BRANCH_LAYERS + 1)));
  return ENCOUNTER_TIERS[i];
}

/** Pure, seeded like everything else in `engine/`. Returns the map and the advanced rng state. */
export function generateMap(seed: number): [GameMap, number] {
  let rng = seed;
  const nodes: Record<string, MapNode> = {};
  const layers: string[][] = [];

  // Entry layer: a single fight node, no choice before it.
  {
    const id = 'L0N0';
    let enemyId: string;
    [enemyId, rng] = pickEnemy(tierForLayer(0), rng);
    nodes[id] = { id, type: 'fight', enemyId, layer: 0, next: [] };
    layers.push([id]);
  }

  // Middle branching layers.
  let hasRestInBack = false;
  for (let layer = 1; layer <= BRANCH_LAYERS; layer++) {
    const isBack = layer > BRANCH_LAYERS - REST_HEAL_LAYERS;
    const weights = layer === BRANCH_LAYERS ? FINAL_WEIGHTS : MIDDLE_WEIGHTS;
    let count: number;
    [count, rng] = randomInt(rng, MAX_NODES - MIN_NODES + 1);
    count += MIN_NODES;
    const ids: string[] = [];
    for (let n = 0; n < count; n++) {
      const id = `L${layer}N${n}`;
      let type: NodeType;
      [type, rng] = pickType(weights, rng);
      let enemyId: string | undefined;
      if (type === 'fight' || type === 'elite') {
        [enemyId, rng] = pickEnemy(tierForLayer(layer), rng);
      }
      if (type === 'rest' && isBack) hasRestInBack = true;
      nodes[id] = { id, type, enemyId, layer, next: [] };
      ids.push(id);
    }
    layers.push(ids);
  }

  // Guarantee a rest node somewhere in the back stretch, so a run is never forced to the boss raw.
  if (!hasRestInBack) {
    const backLayers = layers.slice(-REST_HEAL_LAYERS).flat();
    let idx: number;
    [idx, rng] = randomInt(rng, backLayers.length);
    nodes[backLayers[idx]].type = 'rest';
    nodes[backLayers[idx]].enemyId = undefined;
  }

  // Boss: a single node fed by every node in the last branching layer.
  const bossId = 'boss';
  nodes[bossId] = { id: bossId, type: 'boss', enemyId: BOSS_ID, layer: BRANCH_LAYERS + 1, next: [] };
  layers.push([bossId]);

  // Edges: each node connects to 1-2 nodes in the next layer; every node gets >=1 incoming edge.
  for (let layer = 0; layer < layers.length - 1; layer++) {
    const from = layers[layer];
    const to = layers[layer + 1];
    const toIsBoss = to.length === 1 && to[0] === bossId;
    for (const fromId of from) {
      if (toIsBoss) {
        nodes[fromId].next = [bossId];
        continue;
      }
      let edgeCount: number;
      [edgeCount, rng] = randomInt(rng, 2);
      edgeCount += 1;
      const targets = new Set<string>();
      for (let k = 0; k < edgeCount; k++) {
        let idx: number;
        [idx, rng] = randomInt(rng, to.length);
        targets.add(to[idx]);
      }
      nodes[fromId].next = [...targets];
    }
    if (!toIsBoss) {
      for (const toId of to) {
        const hasIncoming = from.some((f) => nodes[f].next.includes(toId));
        if (!hasIncoming) {
          let idx: number;
          [idx, rng] = randomInt(rng, from.length);
          nodes[from[idx]].next.push(toId);
        }
      }
    }
  }

  return [{ nodes, layers }, rng];
}
