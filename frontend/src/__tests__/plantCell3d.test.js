import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { PARTS } from '../simulations/biology/plantCell.logic';
import { buildCellScene, disposeScene, pickPart, setHighlight } from '../simulations/biology/plantCell3d.scene';

const ray = (from, to) => new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...to).sub(new THREE.Vector3(...from)).normalize());
const CAMERA = [0, 0, 9];

describe('3D plant cell scene (geometry and picking - no WebGL needed)', () => {
  test('contains every one of the six parts, with 6 chloroplasts', () => {
    const { byPart } = buildCellScene();
    PARTS.forEach((p) => expect(byPart.get(p.id).length, p.id).toBeGreaterThan(0));
    expect(byPart.get('chloroplast')).toHaveLength(6);
  });
  test('clicking through the glassy walls selects the organelle inside', () => {
    const { scene, pickables } = buildCellScene();
    scene.updateMatrixWorld(true);
    expect(pickPart(ray(CAMERA, [-1.05, -0.2, 0.25]), pickables)).toBe('nucleus');
    expect(pickPart(ray(CAMERA, [1.35, 0.8, 0.45]), pickables)).toBe('chloroplast');
    expect(pickPart(ray(CAMERA, [0.55, 0, 0]), pickables)).toBe('vacuole');
  });
  test('clicking an empty part of the wall selects the cell wall; clicking outside selects nothing', () => {
    const { scene, pickables } = buildCellScene();
    scene.updateMatrixWorld(true);
    expect(pickPart(ray(CAMERA, [1.6, 1.1, 1.15]), pickables)).toBe('cell-wall');
    expect(pickPart(ray(CAMERA, [6, 5, 0]), pickables)).toBeNull();
  });
  test('highlighting lights up only the selected part', () => {
    const { byPart } = buildCellScene();
    setHighlight(byPart, 'nucleus');
    expect(byPart.get('nucleus')[0].material.emissiveIntensity).toBeGreaterThan(0);
    expect(byPart.get('vacuole')[0].material.emissiveIntensity).toBe(0);
    setHighlight(byPart, null);
    expect(byPart.get('nucleus')[0].material.emissiveIntensity).toBe(0);
  });
  test('disposing frees geometries and materials', () => {
    const { scene, pickables } = buildCellScene();
    let disposed = 0;
    pickables.forEach((m) => { m.geometry.addEventListener('dispose', () => disposed++); });
    disposeScene(scene);
    expect(disposed).toBe(pickables.length);
  });
});
