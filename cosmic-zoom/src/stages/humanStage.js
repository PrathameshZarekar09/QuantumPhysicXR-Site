import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { audio } from '../audio.js';

export class HumanStage {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.time = 0;
    this.interactables = [];

    this.group.position.set(0, 1.2, -0.85);
    this.scene.add(this.group);

    this.loadHumanModel();
  }

  loadHumanModel() {
    try {
      const loader = new GLTFLoader();
      loader.load('./models/human.glb', (gltf) => {
        this.model = gltf.scene;
        // Clean Object MaxDim is ~2.0m; scaling to ~0.85m height
        this.model.scale.setScalar(0.42);
        this.model.position.set(0, -0.42, 0);

        this.model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        this.model.userData = {
          isInteractive: true,
          onPinchGrab: () => {
            audio.playClick();
            this.model.rotation.y += 0.4;
          }
        };
        this.interactables.push(this.model);

        this.group.add(this.model);
      }, undefined, (err) => {
        console.warn('human.glb load note:', err);
      });
    } catch (e) {
      console.warn('Error loading human.glb:', e);
    }
  }

  getInteractables() {
    return this.interactables;
  }

  update(delta) {
    if (!this.group.visible) return;
    this.time += delta;

  }
}
