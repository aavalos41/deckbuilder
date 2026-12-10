import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../data/enemies';
import { RELICS } from '../data/relics';
import { endTurn, playCard, startCombat } from './combat';
import { chooseNode, chooseRelic, chooseReward, newRun, resolveCombat } from './run';
import type { RunState } from './types';

ENEMIES.t_idle = { id: 't_idle', name: 'Idle', maxHp: 500, pattern: [{ type: 'block', amount: 0 }] };
RELICS.t_turnBlock = { id: 't_turnBlock', name: 'T Turn', text: '',
  triggers: [{ on: 'turnStart', effects: [{ type: 'block', amount: 3 }] }] };

/** A fresh combat against an idle 500-HP enemy with the given relics. */
function fight(relics: string[]): RunState {
  const run = newRun(1);
  run.relics = relics;
  return startCombat(run, 't_idle');
}

/** Wins the current fight with one Strike and resolves it. */
function win(run: RunState): RunState {
  run.combat!.enemy.hp = 1;
  run.combat!.hand = [{ uid: 'w', defId: 'strike' }];
  return resolveCombat(playCard(run, 'w'));
}

describe('relic hooks', () => {
  it('combatStart: Whetstone, Iron Ring, Lantern', () => {
    const run = fight(['whetstone', 'ironRing', 'lantern']);
    expect(run.player.strength).toBe(1);
    expect(run.player.block).toBe(8);
    expect(run.combat!.energy).toBe(4);
  });

  it('turnStart fires from turn 2, not turn 1', () => {
    let run = fight(['t_turnBlock']);
    expect(run.player.block).toBe(0);
    run = endTurn(run);
    expect(run.player.block).toBe(3);
  });

  it('cardPlayed respects cardType (Spiked Glove only on attacks)', () => {
    let run = fight(['spikedGlove']);
    run.combat!.hand = [{ uid: 'd', defId: 'defend' }, { uid: 's', defId: 'strike' }];
    run = playCard(run, 'd');
    expect(run.combat!.enemy.hp).toBe(500);
    run = playCard(run, 's');
    expect(run.combat!.enemy.hp).toBe(500 - 6 - 1);
  });

  it('combatEnd: Ember Heart heals 6 after a win, capped at max', () => {
    let run = fight(['emberHeart']);
    run.player.hp = 40;
    run = win(run);
    expect(run.player.hp).toBe(46);
    run = fight(['emberHeart']);
    run.player.hp = run.player.maxHp - 2;
    expect(win(run).player.hp).toBe(run.player.maxHp);
  });
});

/** Marks the run's current node as an elite, in place. */
function markElite(run: RunState): RunState {
  run.map.nodes[run.position].type = 'elite';
  return run;
}

describe('elite relics', () => {
  it('no relic after a plain fight win', () => {
    expect(win(newRun(3)).phase).toBe('reward');
  });

  it('an elite win offers 2 distinct unowned relics, deterministically', () => {
    const atElite = () => { const r = markElite(newRun(3)); r.relics = ['whetstone']; return win(r); };
    const run = atElite();
    expect(run.phase).toBe('relic');
    expect(run.relicOptions).toHaveLength(2);
    expect(new Set(run.relicOptions).size).toBe(2);
    expect(run.relicOptions).not.toContain('whetstone');
    expect(atElite().relicOptions).toEqual(run.relicOptions);
  });

  it('choosing a relic keeps it and moves on to the card reward', () => {
    let run = markElite(newRun(3));
    run = win(run);
    const passives = [...run.relics];
    const pick = run.relicOptions[1];
    run = chooseRelic(run, pick);
    expect(run.relics).toEqual([...passives, pick]);
    expect(run.phase).toBe('reward');
    expect(run.rewardOptions).toHaveLength(3);
    run = chooseReward(run, null);
    expect(run.phase).toBe('map');
    expect(run.relics).toEqual([...passives, pick]);
  });

  it('never offers loadout passives, even to a run without them', () => {
    for (let seed = 0; seed < 50; seed++) {
      const run = markElite(newRun(seed));
      run.relics = [];
      const offered = win(run).relicOptions;
      expect(offered).not.toContain('jaguarSpirit');
      expect(offered).not.toContain('eagleSpirit');
    }
  });

  it('ignores a relic that was not offered', () => {
    let run = markElite(newRun(3));
    run = win(run);
    const notOffered = Object.keys(RELICS).find((id) => !run.relicOptions.includes(id))!;
    expect(chooseRelic(run, notOffered)).toBe(run);
  });

  it('skips the relic phase if fewer than 2 are left', () => {
    const run = markElite(newRun(3));
    run.relics = Object.keys(RELICS).slice(1);
    expect(win(run).phase).toBe('reward');
  });
});

describe('treasure relics', () => {
  it('grants exactly one relic and returns to the map', () => {
    let run = win(newRun(5));
    run = chooseReward(run, null); // -> 'map', reachable nodes are the entry node's `next`
    const nextId = run.map.nodes[run.position].next[0];
    run.map.nodes[nextId].type = 'treasure';
    run = chooseNode(run, nextId);
    expect(run.phase).toBe('relic');
    expect(run.relicOptions).toHaveLength(1);
    const pick = run.relicOptions[0];
    run = chooseRelic(run, pick);
    expect(run.relics).toContain(pick);
    expect(run.phase).toBe('map');
  });
});

