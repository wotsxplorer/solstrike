/**
 * "Demo" tab config — an isolated beta test area that runs the existing betting/
 * prediction flow on a real, currently-active soccer league (J League by default,
 * since the World Cup has no fixtures until June 11). Demo fixtures live in the
 * same `matches` table but are tagged with DEMO_GROUP as their `group_round`, so
 * the World Cup views filter them out and the /demo tab filters them in.
 */

/** the-odds-api sport key the Demo tab pulls fixtures from. */
export const DEMO_SPORT_KEY = process.env.DEMO_SPORT_KEY || "soccer_japan_j_league";

/** `group_round` marker that flags a match as a Demo-tab fixture. */
export const DEMO_GROUP = "J1 League";
