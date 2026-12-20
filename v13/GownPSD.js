/**
 * Last Barricade · V2 / 03
 * One instance per character. Call update(seconds) AFTER all pose, IK and
 * helper-bone updates. This module writes only the garment morph influences.
 * Bone rotations are local and use the original glTF rest axes.
 */
function createGownController(root, { halfLife = 0, garment, calibration } = {}) {
  const gown = garment ?? root.getObjectByName('Hospital_Gown');
  const cfg = calibration ?? gown?.userData.gownPSD;
  if (!gown || !cfg) throw new Error('Hospital_Gown with V2/03 calibration is required');
  if (!Number.isFinite(halfLife) || halfLife < 0) throw new RangeError('Invalid halfLife in seconds');
  const byName = new Map();
  const surfaces = [];
  const clean = name => name.replace(/^mixamorig:?/, '');
  gown.traverse(o => {
    if (!o.isSkinnedMesh) return;
    for (const b of o.skeleton.bones) byName.set(clean(b.name), b);
    surfaces.push(o);
  });
  if (!surfaces.length) throw new Error('No skinned gown primitives found');
  const bones = cfg.bones.map(name => {
    const b = byName.get(name);
    if (!b) throw new Error('Missing V2 joint ' + name);
    return b;
  });
  const count = cfg.names.length;
  const errors = new Float64Array(count * bones.length);
  const regions = Object.entries(cfg.zones).map(([name, weights], z) => {
    const channels = Object.entries(weights).map(([bone, w]) => [cfg.bones.indexOf(bone), w * .01]);
    const slots = surfaces.map(mesh => cfg.names.slice(1).map(key => {
      const index = mesh.morphTargetDictionary?.[name + '__' + key];
      if (!Number.isInteger(index)) throw new Error('Missing shape ' + name + '__' + key);
      return index;
    }));
    return {name, channels, slots, scale: cfg.scales[z], scores: new Float64Array(count),
            values: new Float64Array(count), distance: 0};
  });
  // Local tangent corrections keep neighbouring folds together for small
  // independent arm adjustments. They decay smoothly outside each anchor.
  const sine = Math.sin(4*Math.PI/180);
  const ease = cfg.ease.map(({bone, ref, prefix, zone}) => {
    const k = cfg.bones.indexOf(bone);
    const slots = surfaces.map(mesh => ['X','Y','Z'].map(axis => {
      const index = mesh.morphTargetDictionary?.[prefix+'_'+axis];
      if (!Number.isInteger(index)) throw new Error('Missing shape '+prefix+'_'+axis);
      return index;
    }));
    return {k, ref, zone, slots, r:cfg.quaternions[ref][k], values:new Float64Array(3)};
  });
  let started = false;
  function update(dt = 0, snap = false) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('dt must be seconds >= 0');
    // Rotation distance is sin²(half angle). q and -q are equivalent.
    for (let k = 0; k < bones.length; ++k) {
      const q = bones[k].quaternion;
      const n = q.x*q.x + q.y*q.y + q.z*q.z + q.w*q.w;
      if (!(n > 1e-15) || !Number.isFinite(n)) throw new Error('Bad joint rotation ' + bones[k].name);
      for (let i = 0; i < count; ++i) {
        const r = cfg.quaternions[i][k];
        const dot = q.x*r[0] + q.y*r[1] + q.z*r[2] + q.w*r[3];
        errors[k*count+i] = Math.max(0, 1-dot*dot/n);
      }
    }
    // Smooth normalized radial weights. The reference T shape contributes
    // to the denominator only. No nearest-pose switch or time-based lookup.
    const blend = !started || snap || halfLife === 0 ? 1 : -Math.expm1(-Math.LN2 * dt/halfLife);
    for (const region of regions) {
      let sum = 0, minimum = Infinity;
      const {channels, values, scores, slots, scale} = region;
      for (let i = 0; i < count; ++i) {
        let d = 0;
        for (let j = 0; j < channels.length; ++j) {
          const c = channels[j];
          d += c[1] * errors[c[0]*count+i];
        }
        const divisor = 1 + scale*d;
        const score = (1+.002/(.000005+d))/((1e-9+d)*divisor*divisor);
        scores[i] = score;
        sum += score;
        minimum = Math.min(minimum, d);
      }
      region.total = sum;
      region.distance = minimum;
      for (let i = 0; i < count; ++i) {
        const w = scores[i]/sum;
        values[i] = blend === 1 ? w : values[i]+blend*(w-values[i]);
        if (i === 0) continue;
        for (let j = 0; j < surfaces.length; ++j) {
          surfaces[j].morphTargetInfluences[slots[j][i-1]] = values[i];
        }
      }
    }
    for (const e of ease) {
      const {k, ref, zone, slots, r, values} = e;
      const q = bones[k].quaternion;
      const n = q.x*q.x + q.y*q.y + q.z*q.z + q.w*q.w;
      const dot = q.x*r[0] + q.y*r[1] + q.z*r[2] + q.w*r[3];
      const d = 4*errors[k*count+ref]/((2.6*sine)**2);
      const region = regions[zone];
      const amp = 2*dot*region.scores[ref]/(region.total*n*sine*Math.sqrt(1+d*d*d));
      for (let a=0; a<3; ++a) {
        // Vector component of inverse(reference) * local quaternion
        const raw = a === 0 ? r[3]*q.x-r[0]*q.w-r[1]*q.z+r[2]*q.y
                  : a === 1 ? r[3]*q.y-r[1]*q.w-r[2]*q.x+r[0]*q.z
                            : r[3]*q.z-r[2]*q.w-r[0]*q.y+r[1]*q.x;
        values[a] = blend === 1 ? raw*amp : values[a]+blend*(raw*amp-values[a]);
        for (let j=0; j<surfaces.length; ++j) {
          surfaces[j].morphTargetInfluences[slots[j][a]] = values[a];
        }
      }
    }
    started = true;
  }
  function reset() { update(0, true); }
  function disable() {
    started = false;
    for (const r of regions.concat(ease)) for (let j=0; j<surfaces.length; ++j) {
      for (const index of r.slots[j]) surfaces[j].morphTargetInfluences[index] = 0;
    }
  }
  return {update, reset, disable, regions, ease, names: cfg.names};
}
