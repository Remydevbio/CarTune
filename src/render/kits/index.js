import * as C from './city.js';
import * as B from './build.js';
import * as N from './nature.js';
import * as X from './more.js';
import * as R from './race.js';
/** Special builders by name; each gets the stage context and adds to its group. An entry of `look.kit` is a name or [name, options]. */
export const KITS = {
  gallery: B.gallery, skyline: C.skyline, lamps: C.streetLamps, hamlet: N.hamlet, shrine: N.shrine, arches: N.arches, plumes: N.plumes, fence: N.fence, containers: X.containers, falls: X.falls, flags: X.flags, deck: X.deck,
  gate: R.gate, pits: R.pits, stands: R.stands, boards: R.boards, cones: R.cones, hangars: R.hangars, huts: R.huts, crowd: R.crowd, tape: R.tape, poles: R.poles,
  async street(ctx, o) { ctx.near = [...(ctx.near ?? []), ...(await C.street(ctx, o))]; },
  async signs(ctx, o) { const l = await C.signs(ctx, ctx.near ?? [], o); C.lights(ctx, l.map((s) => ({ ...s, size: 2.2, k: 0.8 })), { power: 46, reach: 16, halo: 0.35, bulb: false }); },
  async wet(ctx) { await C.wetFronts(ctx); },
};
