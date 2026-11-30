import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildCellScene, disposeScene, pickPart, setHighlight } from './plantCell3d.scene';

// Interactive 3D plant cell. Drag to rotate, scroll/pinch to zoom, click a part to select it.
// Renders ON DEMAND (only when the view changes) so it stays light on low-end computers.
export default function PlantCell3D({ selected, onSelect }) {
  const host = useRef(null);
  const state = useRef({});

  useEffect(() => {
    const el = host.current;
    const { scene, byPart, pickables } = buildCellScene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
    camera.position.set(3.4, 2.2, 6.2);
    const renderer = new THREE.WebGLRenderer({ antialias: window.devicePixelRatio < 2, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    el.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.setAttribute('aria-label', '3D model of a plant cell. Drag to rotate, scroll to zoom, click a part to select it.');
    renderer.domElement.setAttribute('role', 'img');

    const render = () => renderer.render(scene, camera);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.minDistance = 4;
    controls.maxDistance = 11;
    controls.addEventListener('change', render);

    const resize = () => {
      const w = el.clientWidth || 400;
      const h = Math.round(w * 0.72);
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      render();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    // click = pointer down and up without dragging
    const ray = new THREE.Raycaster();
    let down = null;
    const onDown = (e) => { down = { x: e.clientX, y: e.clientY }; };
    const onUp = (e) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, camera);
      const id = pickPart(ray, pickables);
      if (id) state.current.onSelect(id);
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);

    state.current = { onSelect, byPart, render };
    resize();

    return () => {
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      disposeScene(scene);
      renderer.dispose();
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { state.current.onSelect = onSelect; });
  useEffect(() => {
    if (!state.current.byPart) return;
    setHighlight(state.current.byPart, selected);
    state.current.render();
  }, [selected]);

  return <div ref={host} className="w-full overflow-hidden rounded-2xl bg-gradient-to-b from-lab-50 to-white ring-1 ring-slate-100" />;
}
