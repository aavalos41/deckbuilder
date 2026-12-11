import { useEffect, useRef, useState } from 'react';
import { CARDS } from '../data/cards';
import { ENEMIES } from '../data/enemies';
import { DEFAULT_LOADOUT, LOADOUT_KINDS, LOADOUTS } from '../data/loadouts';
import { RELICS } from '../data/relics';
import { canPlay, currentIntent, describeIntent, endTurn, playCard } from '../engine/combat';
import { newSeed } from '../engine/rng';
import {
  REST_HEAL_FRACTION, chooseNode, chooseRelic, chooseReward, leaveShop, newRun, rest, resolveCombat,
} from '../engine/run';
import { loadRun, saveRun } from '../engine/save';
import type { CardInstance, RunState } from '../engine/types';
import { HpBar } from './Bar';
import { Card } from './Card';
import { MapView } from './MapView';
import { Relics } from './Relics';
import { Statuses } from './Statuses';

export default function App() {
  const [run, setRun] = useState<RunState | null>(() => loadRun());

  useEffect(() => saveRun(run), [run]);

  // Move to reward/victory/defeat once a fight ends.
  useEffect(() => {
    if (run?.phase === 'combat' && run.combat && run.combat.result !== 'ongoing') {
      const t = setTimeout(() => setRun((r) => (r ? resolveCombat(r) : r)), 600);
      return () => clearTimeout(t);
    }
  }, [run]);

  if (!run) return <Title onStart={(sources) => setRun(newRun(newSeed(), sources))} />;
  if (run.phase === 'victory' || run.phase === 'defeat') {
    return <End run={run} onRestart={() => setRun(null)} />;
  }
  if (run.phase === 'relic') {
    return <RelicChoice run={run} onPick={(id) => setRun(chooseRelic(run, id))} />;
  }
  if (run.phase === 'reward') {
    return <Reward run={run} onPick={(id) => setRun(chooseReward(run, id))} />;
  }
  if (run.phase === 'rest') {
    return <Rest run={run} onRest={() => setRun(rest(run))} />;
  }
  if (run.phase === 'shop') {
    return <Shop onLeave={() => setRun(leaveShop(run))} />;
  }
  if (run.phase === 'map') {
    return <MapView run={run} onChoose={(id) => setRun(chooseNode(run, id))} />;
  }
  return <Combat run={run} setRun={setRun} />;
}

/** Title + run-start picker: one list per loadout kind, one source picked from each. */
function Title({ onStart }: { onStart: (sources: string[]) => void }) {
  // One chosen source id per kind, in LOADOUT_KINDS order.
  const [picked, setPicked] = useState<string[]>(DEFAULT_LOADOUT);
  return (
    <main className="screen screen--center">
      <h1 className="title">Deckbuilder</h1>
      <p className="muted">A branching path to one boss. Fight, rest, and loot your way there.</p>
      {LOADOUT_KINDS.map((kind, k) => (
        <section key={kind.id} className="loadout" aria-label={kind.label}>
          <h2 className="loadout__kind">{kind.label}</h2>
          {Object.values(LOADOUTS).filter((s) => s.kind === kind.id).map((s) => (
            <button
              key={s.id}
              className={`btn relic-option${picked[k] === s.id ? ' loadout__option--on' : ''}`}
              aria-pressed={picked[k] === s.id}
              onClick={() => setPicked(picked.map((id, i) => (i === k ? s.id : id)))}
            >
              <span className="relic-option__name">{s.name}</span>
              <span className="small muted">{s.description}</span>
            </button>
          ))}
        </section>
      ))}
      <button className="btn btn--primary" onClick={() => onStart(picked)}>Start run</button>
    </main>
  );
}

interface FxNumber { id: number; target: 'enemy' | 'player'; kind: 'damage' | 'block' | 'heal'; amount: number; jitter: number }
interface FlyingCard {
  id: number; name: string; type: string;
  left: number; top: number; width: number; height: number;
  dx: number; dy: number; phase: 'start' | 'end';
}

let fxSeq = 0;

function Combat({ run, setRun }: { run: RunState; setRun: (r: RunState) => void }) {
  const c = run.combat!;
  const enemyDef = ENEMIES[c.enemy.defId];
  const intent = currentIntent(c.enemy);
  const over = c.result !== 'ongoing';

  const enemyRef = useRef<HTMLElement>(null);
  const cardRefs = useRef(new Map<string, HTMLButtonElement>());
  const [fx, setFx] = useState<FxNumber[]>([]);
  const [flying, setFlying] = useState<FlyingCard | null>(null);
  const [enemyShaking, setEnemyShaking] = useState(false);
  const [playerShaking, setPlayerShaking] = useState(false);
  const [intentPulsing, setIntentPulsing] = useState(false);
  const prevTurn = useRef(c.turn);

  useEffect(() => {
    if (prevTurn.current !== c.turn) {
      prevTurn.current = c.turn;
      setIntentPulsing(true);
    }
  }, [c.turn]);

  // Compares combat state before/after an action and turns the HP/block deltas it produced
  // into floating numbers + a shake, rather than animating each engine step individually.
  function applyRun(next: RunState) {
    if (next.combat) {
      const events: FxNumber[] = [];
      const pushDelta = (target: FxNumber['target'], prevHp: number, nextHp: number, prevBlock: number, nextBlock: number) => {
        const dmg = prevHp - nextHp;
        if (dmg > 0) events.push({ id: fxSeq++, target, kind: 'damage', amount: dmg, jitter: ((fxSeq * 37) % 36) - 18 });
        else if (dmg < 0) events.push({ id: fxSeq++, target, kind: 'heal', amount: -dmg, jitter: ((fxSeq * 37) % 36) - 18 });
        const blockGain = nextBlock - prevBlock;
        if (blockGain > 0) events.push({ id: fxSeq++, target, kind: 'block', amount: blockGain, jitter: ((fxSeq * 37) % 36) - 18 });
      };
      pushDelta('enemy', c.enemy.hp, next.combat.enemy.hp, c.enemy.block, next.combat.enemy.block);
      pushDelta('player', run.player.hp, next.player.hp, run.player.block, next.player.block);
      if (events.length) {
        setFx((f) => [...f, ...events]);
        for (const e of events) setTimeout(() => setFx((f) => f.filter((x) => x.id !== e.id)), 900);
      }
      if (next.combat.enemy.hp < c.enemy.hp) setEnemyShaking(true);
      if (next.player.hp < run.player.hp) setPlayerShaking(true);
    }
    setRun(next);
  }

  function handlePlay(card: CardInstance) {
    const btn = cardRefs.current.get(card.uid);
    const enemyEl = enemyRef.current;
    const def = CARDS[card.defId];
    const next = playCard(run, card.uid);
    if (next !== run && btn && enemyEl) {
      const startRect = btn.getBoundingClientRect();
      const endRect = enemyEl.getBoundingClientRect();
      const id = fxSeq++;
      setFlying({
        id,
        name: def.name,
        type: def.type,
        left: startRect.left,
        top: startRect.top,
        width: startRect.width,
        height: startRect.height,
        dx: (endRect.left + endRect.width / 2) - (startRect.left + startRect.width / 2),
        dy: (endRect.top + endRect.height / 2) - (startRect.top + startRect.height / 2),
        phase: 'start',
      });
      requestAnimationFrame(() => requestAnimationFrame(() => {
        setFlying((f) => (f && f.id === id ? { ...f, phase: 'end' } : f));
      }));
      setTimeout(() => setFlying((f) => (f && f.id === id ? null : f)), 420);
    }
    applyRun(next);
  }

  return (
    <main className="screen combat">
      <header className="topbar">
        <span>Floor {run.map.nodes[run.position].layer + 1}/{run.map.layers.length}</span>
        <span>Turn {c.turn}</span>
        <span>Deck {run.deck.length}</span>
      </header>

      <section className={`enemy${enemyShaking ? ' shake' : ''}`} ref={enemyRef} onAnimationEnd={() => setEnemyShaking(false)}>
        <div className="enemy__name">{enemyDef.name}{enemyDef.boss && ' 👑'}</div>
        <div className={`enemy__intent${intentPulsing ? ' intent-pulse' : ''}`} onAnimationEnd={() => setIntentPulsing(false)}>
          {over ? (c.result === 'won' ? 'Defeated' : '—') : `Intends: ${describeIntent(intent, c.enemy, run.player)}`}
        </div>
        <HpBar hp={c.enemy.hp} maxHp={c.enemy.maxHp} block={c.enemy.block} />
        <Statuses who={c.enemy} />
        {fx.filter((f) => f.target === 'enemy').map((f) => (
          <span key={f.id} className={`fx-number fx-number--${f.kind}`} style={{ left: `calc(50% + ${f.jitter}px)` }}>
            {f.kind === 'damage' ? `-${f.amount}` : f.kind === 'heal' ? `+${f.amount}` : `+${f.amount} 🛡`}
          </span>
        ))}
      </section>

      <section className="log" aria-live="polite">
        {c.log.slice(-4).map((line, i) => (
          <div key={c.log.length - 4 + i}>{line}</div>
        ))}
      </section>

      <section className={`player${playerShaking ? ' shake' : ''}`} onAnimationEnd={() => setPlayerShaking(false)}>
        <div className="player__row">
          <span className="energy" aria-label={`${c.energy} energy`}>⚡ {c.energy}/{c.maxEnergy}</span>
          <span className="muted small">Draw {c.drawPile.length} · Discard {c.discardPile.length}
            {c.exile.length > 0 && <> · Exile {c.exile.length}</>}</span>
        </div>
        <HpBar hp={run.player.hp} maxHp={run.player.maxHp} block={run.player.block} />
        <Statuses who={run.player} />
        <Relics ids={run.relics} />
        {fx.filter((f) => f.target === 'player').map((f) => (
          <span key={f.id} className={`fx-number fx-number--${f.kind}`} style={{ left: `calc(50% + ${f.jitter}px)` }}>
            {f.kind === 'damage' ? `-${f.amount}` : f.kind === 'heal' ? `+${f.amount}` : `+${f.amount} 🛡`}
          </span>
        ))}
      </section>

      <section className="hand">
        {c.hand.map((card) => (
          <Card
            key={card.uid}
            ref={(el) => {
              if (el) cardRefs.current.set(card.uid, el);
              else cardRefs.current.delete(card.uid);
            }}
            def={CARDS[card.defId]}
            playable={canPlay(run, card)}
            onClick={() => handlePlay(card)}
          />
        ))}
      </section>

      <button className="btn btn--primary endturn" onClick={() => applyRun(endTurn(run))} disabled={over}>
        End turn
      </button>

      {flying && (
        <div
          className={`card card--${flying.type} card-fly`}
          style={{
            left: flying.left,
            top: flying.top,
            width: flying.width,
            height: flying.height,
            transform: flying.phase === 'end' ? `translate(${flying.dx}px, ${flying.dy}px) scale(0.35)` : 'translate(0, 0) scale(1)',
            opacity: flying.phase === 'end' ? 0 : 1,
          }}
        >
          <span className="card__name">{flying.name}</span>
        </div>
      )}
    </main>
  );
}

function RelicChoice({ run, onPick }: { run: RunState; onPick: (id: string) => void }) {
  const fromTreasure = run.map.nodes[run.position].type === 'treasure';
  return (
    <main className="screen screen--center">
      <h2>{fromTreasure ? 'Treasure!' : 'Victory!'}</h2>
      <p className="muted">HP {run.player.hp}/{run.player.maxHp}. Take a relic:</p>
      <div className="relic-choice">
        {run.relicOptions.map((id) => (
          <button key={id} className="btn relic-option" onClick={() => onPick(id)}>
            <span className="relic-option__name">✦ {RELICS[id].name}</span>
            <span className="small muted">{RELICS[id].text}</span>
          </button>
        ))}
      </div>
    </main>
  );
}

function Reward({ run, onPick }: { run: RunState; onPick: (id: string | null) => void }) {
  return (
    <main className="screen screen--center">
      <h2>Victory!</h2>
      <p className="muted">HP {run.player.hp}/{run.player.maxHp}. Add a card to your deck:</p>
      <div className="reward">
        {run.rewardOptions.map((id) => (
          <Card key={id} def={CARDS[id]} onClick={() => onPick(id)} />
        ))}
      </div>
      <button className="btn" onClick={() => onPick(null)}>Skip</button>
    </main>
  );
}

function Rest({ run, onRest }: { run: RunState; onRest: () => void }) {
  const missing = run.player.maxHp - run.player.hp;
  const healAmount = Math.min(missing, Math.round(run.player.maxHp * REST_HEAL_FRACTION));
  return (
    <main className="screen screen--center">
      <h2>🔥 Rest site</h2>
      <p className="muted">HP {run.player.hp}/{run.player.maxHp}.</p>
      {healAmount > 0 ? (
        <button className="btn btn--primary" onClick={onRest}>Heal {healAmount} HP</button>
      ) : (
        <button className="btn btn--primary" onClick={onRest}>Continue (full HP)</button>
      )}
    </main>
  );
}

function Shop({ onLeave }: { onLeave: () => void }) {
  return (
    <main className="screen screen--center">
      <h2>🛒 Shop</h2>
      <p className="muted">Nothing to buy yet.</p>
      <button className="btn btn--primary" onClick={onLeave}>Continue</button>
    </main>
  );
}

function End({ run, onRestart }: { run: RunState; onRestart: () => void }) {
  const won = run.phase === 'victory';
  return (
    <main className="screen screen--center">
      <h1 className="title">{won ? 'You win' : 'Defeated'}</h1>
      <p className="muted">
        {won ? 'The Gatekeeper falls.' : `Fell on floor ${run.map.nodes[run.position].layer + 1}.`}{' '}
        {run.loadout.map((id) => LOADOUTS[id]?.name).join(' · ')} · Seed {run.seed}
      </p>
      <button className="btn btn--primary" onClick={onRestart}>Back to title</button>
    </main>
  );
}
