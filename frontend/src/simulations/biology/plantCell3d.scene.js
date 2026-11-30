import * as THREE from 'three';
import { PARTS } from './plantCell.logic';

const SHELLS = new Set(['cell-wall', 'cell-membrane', 'cytoplasm']);

function mat(color, opacity = 1, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, transparent: opacity < 1, opacity, roughness: 0.55, metalness: 0.05, ...extra });
}

// Builds the plant cell as simple primitives. Each pickable mesh has userData.partId.
export function buildCellScene() {
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  scene.add(group);
  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const sun = new THREE.DirectionalLight(0xffffff, 1.1);
  sun.position.set(3, 5, 4);
  scene.add(sun);

  const pickables = [];
  const byPart = new Map(PARTS.map((p) => [p.id, []]));
  const add = (partId, mesh) => {
    mesh.userData.partId = partId;
    group.add(mesh);
    pickables.push(mesh);
    byPart.get(partId).push(mesh);
    return mesh;
  };
  const color = (id) => PARTS.find((p) => p.id === id).color;

  // cell wall (outer glassy box) and membrane (slightly smaller)
  add('cell-wall', new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.5, 2.3), mat(color('cell-wall'), 0.22, { depthWrite: false })));
  add('cell-membrane', new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.3, 2.1), mat(color('cell-membrane'), 0.2, { depthWrite: false })));
  add('cytoplasm', new THREE.Mesh(new THREE.BoxGeometry(3.3, 2.2, 2.0), mat(color('cytoplasm'), 0.16, { depthWrite: false })));

  // large central vacuole
  const vac = add('vacuole', new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), mat(color('vacuole'), 0.7)));
  vac.scale.set(1.05, 0.8, 0.8);
  vac.position.set(0.55, 0, 0);

  // nucleus with a nucleolus
  const nuc = add('nucleus', new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 18), mat(color('nucleus'))));
  nuc.position.set(-1.05, -0.2, 0.25);
  const nucleolus = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), mat('#4527a0'));
  nucleolus.position.copy(nuc.position).add(new THREE.Vector3(0.1, 0.1, 0.25));
  nucleolus.userData.partId = 'nucleus';
  group.add(nucleolus);
  pickables.push(nucleolus);
  byPart.get('nucleus').push(nucleolus);

  // chloroplasts
  [[-0.9, 0.85, 0.55], [-0.1, 0.9, -0.5], [1.35, 0.8, 0.45], [1.45, -0.7, -0.4], [0.2, -0.95, 0.5], [-1.1, -0.85, -0.45]].forEach(([x, y, z], i) => {
    const c = add('chloroplast', new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), mat(color('chloroplast'))));
    c.scale.set(0.3, 0.16, 0.16);
    c.position.set(x, y, z);
    c.rotation.set(0.3 * i, 0.5 * i, 0.2 * i);
  });

  return { scene, group, pickables, byPart };
}

// Chooses what a click selects. Clicking through the glassy walls should reach the organelles inside,
// so a non-shell hit wins; if only walls are hit, the first (outermost) wall is chosen.
export function pickPart(raycaster, pickables) {
  const hits = raycaster.intersectObjects(pickables, false);
  if (!hits.length) return null;
  const inner = hits.find((h) => !SHELLS.has(h.object.userData.partId));
  return (inner || hits[0]).object.userData.partId;
}

export function setHighlight(byPart, selectedId) {
  byPart.forEach((meshes, id) => {
    meshes.forEach((m) => {
      m.material.emissive = new THREE.Color(id === selectedId ? '#f59e0b' : '#000000');
      m.material.emissiveIntensity = id === selectedId ? 0.55 : 0;
    });
  });
}

export function disposeScene(scene) {
  scene.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
  });
}
