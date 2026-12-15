// Драйверы корректирующих морфов (проверено на three.js r170).
// const update = createCorrectives(gltf.scene);  вызывать ДО анимации (нужна поза покоя),
// затем update() каждый кадр после mixer.update().
import * as THREE from 'three';

export function createCorrectives(root) {
  const bones = {}, rest = {}, meshes = [];
  root.traverse(o => {
    if (o.isBone) { bones[o.name] = o; rest[o.name] = o.quaternion.clone(); }
    if (o.isSkinnedMesh && o.userData.lbDrivers) meshes.push(o);
    else if (o.userData.lbDrivers) o.traverse(c => { if (c.isSkinnedMesh) { c.userData.lbDrivers = o.userData.lbDrivers; meshes.push(c); } });
  });
  if (!meshes.length) throw new Error('В модели не найдены lbDrivers');
  const q = new THREE.Quaternion();
  return function update() {
    for (const mesh of new Set(meshes)) for (const d of mesh.userData.lbDrivers) {
      let x = 0;
      for (const t of d.terms) {
        const n = THREE.PropertyBinding.sanitizeNodeName(t.bone);
        q.copy(rest[n]).invert().multiply(bones[n].quaternion);
        const s = q.w < 0 ? -1 : 1;
        x += 2 * Math.atan2(s * (q.x * t.axis[0] + q.y * t.axis[1] + q.z * t.axis[2]), s * q.w);
      }
      x = THREE.MathUtils.clamp(x / d.angle, 0, 1);
      mesh.morphTargetInfluences[mesh.morphTargetDictionary[d.shape]] =
        d.profile === 'half' ? Math.max(0, Math.min(2 * x, 2 - 2 * x)) : d.profile === 'full' ? Math.max(0, 2 * x - 1) : x;
    }
  };
}
