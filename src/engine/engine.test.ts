import { describe, expect, it } from 'vitest';
import { CARDS } from '../data/cards';
import { endTurn, playCard } from './combat';
import { availableNodes, chooseNode, chooseReward, chooseRelic, leaveShop, newRun, resolveCombat, rest } from './run';
import { shuffle } from './rng';

describe('rng', () => {
  it('is deterministic for a given seed', () => {
    expect(shuffle([1, 2, 3, 4, 5], 42)).toEqual(shuffle([1, 2, 3, 4, 5], 42));
  });
});

describe('run', () => {
  it('starts with 5 cards in hand and 3 energy', () => {
    const run = newRun(123);
    expect(run.combat!.hand).toHaveLength(5);
    expect(run.combat!.energy).toBe(3);
    expect(run.map.layers.at(-1)).toEqual(['boss']);
  });

  it('same seed gives the same run', () => {
    expect(newRun(7)).toEqual(newRun(7));
  });

  it('playing a strike damages the enemy and spends energy', () => {
    let run = newRun(1);
    // force a known hand
    run.combat!.hand = [{ uid: 'x', defId: 'strike' }];
    const hp = run.combat!.enemy.hp;
    run = playCard(run, 'x');
    const strike = CARDS.strike.effects[0];
    if (strike.type !== 'damage') throw new Error('Strike should deal damage');
    expect(run.combat!.enemy.hp).toBe(hp - strike.amount);
    expect(run.combat!.energy).toBe(2);
    expect(run.combat!.discardPile.map((c) => c.uid)).toContain('x');
  });

  it('end turn refills hand and energy', () => {
    let run = newRun(2);
    run = endTurn(run);
    expect(run.combat!.turn).toBe(2);
    expect(run.combat!.energy).toBe(3);
    expect(run.combat!.hand).toHaveLength(5);
  });

  it('winning a fight offers rewards, and picking one adds it to the deck', () => {
    let run = newRun(3);
    run.combat!.enemy.hp = 1;
    run.combat!.hand = [{ uid: 'x', defId: 'strike' }];
    run = resolveCombat(playCard(run, 'x'));
    expect(run.phase).toBe('reward');
    expect(run.rewardOptions).toHaveLength(3);
    const pick = run.rewardOptions[0];
    run = chooseReward(run, pick);
    expect(run.deck.at(-1)!.defId).toBe(pick);
    expect(run.phase).toBe('map');
    expect(availableNodes(run)).toEqual(run.map.nodes[run.position].next);
    expect(availableNodes(run).length).toBeGreaterThan(0);
  });

  it('chooseNode refuses a node that is not currently reachable', () => {
    let run = newRun(3);
    run.combat!.enemy.hp = 1;
    run.combat!.hand = [{ uid: 'x', defId: 'strike' }];
    run = chooseReward(resolveCombat(playCard(run, 'x')), null); // -> 'map'
    const unreachable = Object.keys(run.map.nodes).find((id) => !availableNodes(run).includes(id))!;
    expect(chooseNode(run, unreachable)).toBe(run);
    const reachable = availableNodes(run)[0];
    expect(chooseNode(run, reachable)).not.toBe(run);
  });

  it('a full run reaches victory, winning every fight instantly', () => {
    for (let seed = 0; seed < 20; seed++) {
      let run = newRun(seed);
      let steps = 0;
      while (run.phase !== 'victory' && run.phase !== 'defeat') {
        if (steps++ > 200) throw new Error(`stuck: seed ${seed}, phase ${run.phase}`);
        switch (run.phase) {
          case 'combat':
            run.combat!.enemy.hp = 0;
            run.combat!.result = 'won';
            run = resolveCombat(run);
            break;
          case 'relic':
            run = chooseRelic(run, run.relicOptions[0]);
            break;
          case 'reward':
            run = chooseReward(run, null);
            break;
          case 'rest':
            run = rest(run);
            break;
          case 'shop':
            run = leaveShop(run);
            break;
          case 'map':
            run = chooseNode(run, availableNodes(run)[0]);
            break;
        }
      }
      expect(run.phase).toBe('victory');
    }
  });
});
