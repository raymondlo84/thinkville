/**
 * The headless simulation orchestrator.
 * Ticks the clock, villagers, economy, quests and rumors.
 * Contains zero rendering code — the browser layer subscribes to its
 * event bus, and the Node test suite can run it directly.
 */
import { CONFIG } from '../config.js';
import { EventBus } from '../core/events.js';
import { RNG } from '../core/rng.js';
import { Clock } from '../core/clock.js';
import { createVillager, updateVillager, sayHi, resetVillagerIds } from '../agents/villager.js';
import { restoreNeed } from '../agents/needs.js';
import { VILLAGER_DEFS } from '../world/layout.js';
import { createEconomy, addGold, spendGold, wageFor } from './economy.js';
import { createQuestState, handleQuestEvent } from './quests.js';
import { ambientRumor, rumorForEvent } from './rumors.js';

const HOME_IDS = ['home1', 'home2', 'home3', 'home4'];

export class Simulation {
  constructor(opts = {}) {
    this.bus = new EventBus();
    this.rng = new RNG(opts.seed ?? CONFIG.seed);
    this.clock = new Clock();
    this.economy = createEconomy();
    this.quests = createQuestState();
    this.villagers = [];
    this.speed = 1;
    this.rumorTimer = 20; // game-minutes until next ambient rumor
    this._wire();
    this.reset(opts.seed ?? CONFIG.seed);
  }

  /** Rebuild the whole town deterministically from a seed. */
  reset(seed = CONFIG.seed) {
    resetVillagerIds();
    this.rng.seed(seed);
    this.clock = new Clock();
    this.economy = createEconomy();
    this.quests = createQuestState();
    this.rumorTimer = 20;
    this._lastRumor = null;

    const homes = this.rng.shuffle(HOME_IDS);
    this.villagers = VILLAGER_DEFS.map((def, i) =>
      createVillager(def, this.rng, homes[i % homes.length]));

    this.bus.emit('reset', { sim: this });
    this._emitRumor(ambientRumor(this.rng, this.villagerNames()));
    this._emitRumor(ambientRumor(this.rng, this.villagerNames()));
  }

  villagerNames() {
    return this.villagers.map((v) => v.name);
  }

  villagerById(id) {
    return this.villagers.find((v) => v.id === id) ?? null;
  }

  _ctx() {
    return {
      rng: this.rng,
      clock: this.clock,
      villagers: this.villagers,
      emit: (type, payload) => this.bus.emit(type, payload),
    };
  }

  _emitRumor(text) {
    if (!text) return;
    // Avoid the same line twice in a row (templates are finite).
    if (text === this._lastRumor) return;
    this._lastRumor = text;
    this.bus.emit('rumor', { text, day: this.clock.day, time: this.clock.format() });
  }

  _rumorFromEvent(type, payload) {
    const text = rumorForEvent(this.rng, type, payload, this.villagerNames());
    if (text) this._emitRumor(text);
  }

  /** Subscribe gameplay systems to simulation events. */
  _wire() {
    // Work shifts pay wages.
    this.bus.on('worked', ({ villager }) => {
      const wage = wageFor(villager.job);
      if (wage > 0) {
        addGold(this.economy, wage, `${villager.name} finished a shift`);
        this.bus.emit('gold', { amount: wage, reason: `${villager.name} finished a shift`, villager });
      }
      this._rumorFromEvent('worked', { villager });
    });

    // Social moments gossip sometimes.
    this.bus.on('chatted', (payload) => this._rumorFromEvent('chatted', payload));

    // Quests count everything relevant and pay out on completion.
    const questTypes = ['ate', 'worked', 'arrive', 'chatted', 'party', 'quest'];
    for (const type of questTypes) {
      this.bus.on(type, (payload) => {
        const finished = handleQuestEvent(this.quests, type, payload);
        for (const q of finished) {
          addGold(this.economy, q.reward, `Quest reward: ${q.title}`);
          this.bus.emit('quest', { quest: q, villager: payload?.villager });
          this._rumorFromEvent('quest', { title: q.title });
        }
      });
    }

    // Day rollover.
    this.bus.on('day', ({ day }) => {
      this._emitRumor(rumorForEvent(this.rng, 'day', {}, this.villagerNames()));
      this.bus.emit('toast', { text: `Day ${day} begins over Thinkville.` });
    });
  }

  /** Advance the world by real seconds at the current speed. */
  update(dRealSec) {
    if (this.speed === 0 || dRealSec <= 0) return;
    const dMin = dRealSec * CONFIG.time.minutesPerRealSecond * this.speed;
    this.step(dMin);
  }

  /** Advance the world by an exact number of game-minutes (deterministic). */
  step(dMin) {
    if (dMin <= 0) return;

    const rolled = this.clock.advance(dMin);
    if (rolled) this.bus.emit('day', { day: this.clock.day });

    const ctx = this._ctx();
    for (const v of this.villagers) updateVillager(v, dMin, ctx);

    // Ambient gossip keeps the feed alive.
    this.rumorTimer -= dMin;
    if (this.rumorTimer <= 0) {
      this._emitRumor(ambientRumor(this.rng, this.villagerNames()));
      this.rumorTimer = this.rng.range(25, 60);
    }
  }

  /** Player throws a party: costs gold, boosts everyone's mood. */
  party() {
    if (!spendGold(this.economy, CONFIG.economy.partyCost)) return false;
    for (const v of this.villagers) {
      restoreNeed(v.needs, 'fun', 25);
      restoreNeed(v.needs, 'social', 20);
    }
    this.bus.emit('party', { by: 'player' });
    this._rumorFromEvent('party', {});
    this.bus.emit('toast', { text: 'Party in the plaza! -10 gold' });
    return true;
  }

  /** Player greets a villager. */
  greet(villagerId) {
    const v = this.villagerById(villagerId);
    if (!v) return false;
    sayHi(v, this._ctx());
    return true;
  }

  /** Snapshot for HUD / tests. */
  stats() {
    return {
      day: this.clock.day,
      time: this.clock.format(),
      gold: this.economy.gold,
      population: this.villagers.length,
      speed: this.speed,
      quests: {
        index: this.quests.index,
        allDone: this.quests.allDone,
        completed: this.quests.completed.map((q) => q.id),
        tasks: this.quests.tasks.map((t) => ({
          id: t.id, label: t.label, count: t.count, target: t.target, done: t.done,
        })),
      },
    };
  }
}