/**
 * Pure game-time simulation: day counter, 24h clock, day/night helpers.
 * No rendering, no side effects — fully unit-testable.
 */
import { CONFIG } from '../config.js';

const MINUTES_PER_DAY = 1440;

export class Clock {
  constructor() {
    this.minutes = CONFIG.time.startHour * 60 + CONFIG.time.startMinute;
    this.day = 1;
  }

  get hour() {
    return Math.floor(this.minutes / 60) % 24;
  }

  get minute() {
    return Math.floor(this.minutes) % 60;
  }

  /** 0..1 through the current day (midnight = 0). */
  get normalized() {
    return (this.minutes % MINUTES_PER_DAY) / MINUTES_PER_DAY;
  }

  /**
   * Sun altitude in [-1, 1]. Positive between 06:00 and 18:00,
   * negative at night. Drives the sun/moon rig.
   */
  get sunAltitude() {
    return Math.sin(((this.minutes - 360) / MINUTES_PER_DAY) * Math.PI * 2);
  }

  /** Advance time; returns true when the day rolled over. */
  advance(dMinutes) {
    this.minutes += dMinutes;
    let rolled = false;
    while (this.minutes >= MINUTES_PER_DAY) {
      this.minutes -= MINUTES_PER_DAY;
      this.day += 1;
      rolled = true;
    }
    return rolled;
  }

  format() {
    return `${String(this.hour).padStart(2, '0')}:${String(this.minute).padStart(2, '0')}`;
  }

  isNight() {
    const h = this.hour;
    return h >= CONFIG.time.nightStartHour || h < CONFIG.time.dayStartHour;
  }
}