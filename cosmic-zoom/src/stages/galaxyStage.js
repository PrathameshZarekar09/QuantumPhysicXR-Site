import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { audio } from '../audio.js';

/**
 * GalaxyStage - Milky Way Galaxy showcase at 10^21 m
 * Optimized for silky-smooth 90 FPS in WebXR / Meta Quest 3 and desktop.
 */
export class GalaxyStage {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.time = 0;
    this.interactables = [];

    // Comfortable viewing position in front of user
    this.group.position.set(0, 1.25, -0.9);
    this.scene.add(this.group);

    // 1. Instant procedural galaxy placeholder (zero loading delay)
    this.buildPlaceholderGalaxy();

    // 2. Load full 3D Milky Way model with optimized WebXR rendering
    this.loadGalaxyModel();
  }

  buildPlaceholderGalaxy() {
    this.placeholderGroup = new THREE.Group();
    // Beautiful tilt to view the spiral structure in 3D
    this.placeholderGroup.rotation.x = 0.42;

    // Glowing Galactic Core
    const coreGeo = new THREE.SphereGeometry(0.05, 16, 16);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const core = new THREE.Mesh(coreGeo, coreMat);
    this.placeholderGroup.add(core);

    // Procedural Spiral Arms (1,400 glowing star points)
    const count = 1400;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const cols = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const arm = i % 2 === 0 ? 0 : Math.PI;
      const dist = 0.05 + Math.random() * 0.36;
      const angle = arm + dist * 7.2 + (Math.random() - 0.5) * 0.4;
      pos[i * 3] = Math.cos(angle) * dist;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 0.035 * (1.0 - dist / 0.4);
      pos[i * 3 + 2] = Math.sin(angle) * dist;

      // Color gradient: Golden core -> Electric blue/Cyan -> Violet outer edges
      const c = new THREE.Color();
      if (dist < 0.12) c.setHex(0xfef08a);
      else if (dist < 0.24) c.setHex(0x38bdf8);
      else c.setHex(0xa855f7);

      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.007,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.placeholderPoints = new THREE.Points(geo, mat);
    this.placeholderGroup.add(this.placeholderPoints);
    this.group.add(this.placeholderGroup);
  }

  loadGalaxyModel() {
    try {
      const loader = new GLTFLoader();
      loader.load('./models/MilkyWay.glb', (gltf) => {
        this.model = gltf.scene;
        // Scale to ~0.76m diameter so the majestic spiral structure fills the view comfortably
        this.baseScale = 0.038;
        this.model.scale.setScalar(this.baseScale);
        this.model.position.set(0, 0, 0);
        // Tilt slightly towards the user to showcase the full spiral plane
        this.model.rotation.x = 0.42;

        this.model.traverse((child) => {
          // Hide backdrop, studio floor, and all 75 individual flare planes
          if (/floor|studio|background|flare/i.test(child.name)) {
            child.visible = false;
            return;
          }

          if (child.isMesh) {
            // CRITICAL VR PERFORMANCE FIX:
            // 1. Stars and galaxies are emissive: disable dynamic shadow casting
            child.castShadow = false;
            child.receiveShadow = false;

            // 2. Disable CPU alpha depth sorting on 800,000 triangles
            //    Allow GPU early-Z depth testing (depthWrite = true)
            if (child.material) {
              child.material.transparent = false;
              child.material.depthWrite = true;
              if (child.material.emissive) {
                child.material.emissiveIntensity = 2.2;
              }
            }
          }
        });

        this.model.userData = {
          name: 'Milky Way Galaxy',
          isInteractive: true,
          baseScale: this.baseScale,
          onPinchGrab: () => {
            audio.playClick();
            audio.playChirp('happy');
            this.model.scale.setScalar(this.baseScale * 1.25);
            setTimeout(() => this.model.scale.setScalar(this.baseScale), 400);
          },
          onHoverStart: () => this.model.scale.setScalar(this.baseScale * 1.08),
          onHoverEnd: () => this.model.scale.setScalar(this.baseScale)
        };

        this.interactables.push(this.model);

        // Hide placeholder once the full 3D model is active
        if (this.placeholderGroup) {
          this.placeholderGroup.visible = false;
        }

        this.group.add(this.model);
      }, undefined, (err) => {
        console.warn('MilkyWay.glb load note:', err);
      });
    } catch (e) {
      console.warn('Error loading MilkyWay.glb:', e);
    }
  }

  getInteractables() {
    return this.interactables;
  }

  update(delta) {
    if (!this.group.visible) return;
    this.time += delta;

    // Slow majestic galactic rotation
    if (this.model) {
      this.model.rotation.y += delta * 0.06;
    } else if (this.placeholderGroup && this.placeholderGroup.visible) {
      this.placeholderGroup.rotation.y += delta * 0.06;
    }
  }
}
