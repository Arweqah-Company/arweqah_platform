import { Injectable } from '@nestjs/common';

const WINDOW_MS = 15 * 60 * 1000;

/** How many sign-in attempts one address made on one link in the last 15 minutes (in memory: it only slows guessing, the lock on the person is in the database; a restart forgets the count). */
@Injectable()
export class PortalLoginThrottle {
  private readonly tried = new Map<string, number[]>();

  /** Counts this attempt and says whether the address is still within `max` per window. */
  allow(key: string, max: number, now: Date): boolean {
    const since = now.getTime() - WINDOW_MS;
    const recent = (this.tried.get(key) ?? []).filter((at) => at > since);
    const allowed = recent.length < max;
    this.tried.set(key, allowed ? [...recent, now.getTime()] : recent);
    return allowed;
  }
}
