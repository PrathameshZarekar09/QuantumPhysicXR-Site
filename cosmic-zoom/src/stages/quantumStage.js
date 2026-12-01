import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { audio } from '../audio.js';

/**
 * QuantumStage - Interactive Quark Confinement & Gluon Snap Showcase (10^-18 m)
 * 
 * Features:
 * 1. Visual Overhaul of Proton (uud) and Neutron (udd) with glowing quarks & forcefield bubbles
 * 2. Quantum Foam (Zero-point energy vacuum fluctuations)
 * 3. Interactive Quark Drag & Pinch: Real-time stretch of gluon flux tube with rising tension
 * 4. Asymptotic Freedom: Tension changes color (cyan -> amber -> crimson -> white-hot) & audio rises
 * 5. Climax (E = mc²): Gluon tube snaps with explosive energy shockwave & sparks, materializing
 *    a new Quark-Antiquark pair out of the vacuum to create a MESON!
 * 6. Elastic Snapback: Releasing before threshold snaps the quark back like a cosmic rubber band
 */
export class QuantumStage {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.time = 0;
    this.interactables = [];

    // Stage position in front of viewer
    this.group.position.set(0, 1.25, -0.95);
    this.scene.add(this.group);

    // Inner group for rotating nucleon cluster
    this.modelGroup = new THREE.Group();
    this.group.add(this.modelGroup);

    // State tracking for drag & confinement
    this.quarks = [];
    this.activeQuark = null;
    this.dragStartWorld = new THREE.Vector3();
    this.springQuark = null;
    this.springStart = new THREE.Vector3();
    this.springTarget = new THREE.Vector3();
    this.springTime = 0;

    // Climax & Meson state
    this.isSnapped = false;
    this.snapTimer = 0;
    this.mesonGroup = null;
    this.sparkParticles = null;
    this.sparkVelocities = [];
    this.shockwaveRing = null;

    // Build components
    this.buildQuantumFoam();
    this.buildGluonFluxTube();
    this.buildTensionHUD();
    this.buildStageHeaders();
    this.loadQuarkModel();
  }

  // ---------------------------------------------------------------------------
  // 1. Quantum Foam Particle Field (Zero-Point Vacuum Fluctuation)
  // ---------------------------------------------------------------------------
  buildQuantumFoam() {
    this.foamCount = 360;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(this.foamCount * 3);
    const colors = new Float32Array(this.foamCount * 3);
    this.foamBasePositions = [];

    for (let i = 0; i < this.foamCount; i++) {
      const x = (Math.random() - 0.5) * 1.8;
      const y = (Math.random() - 0.5) * 1.3;
      const z = (Math.random() - 0.5) * 1.3;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      this.foamBasePositions.push(new THREE.Vector3(x, y, z));

      const c = new THREE.Color();
      const r = Math.random();
      if (r < 0.4) c.setHex(0x00f2fe); // Cyan
      else if (r < 0.7) c.setHex(0xa855f7); // Violet
      else if (r < 0.9) c.setHex(0x3b82f6); // Electric Blue
      else c.setHex(0xfacc15); // Golden Spark

      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.016,
      vertexColors: true,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.foamPoints = new THREE.Points(geo, mat);
    this.group.add(this.foamPoints);
  }

  // ---------------------------------------------------------------------------
  // 2. Dynamic Elastic Gluon Flux Tube (Tension Beam)
  // ---------------------------------------------------------------------------
  buildGluonFluxTube() {
    this.fluxGroup = new THREE.Group();
    this.fluxGroup.visible = false;
    this.group.add(this.fluxGroup);

    // Inner core glowing beam
    const coreGeo = new THREE.CylinderGeometry(0.007, 0.007, 1, 16);
    coreGeo.rotateX(Math.PI / 2);
    this.coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95
    });
    this.coreMesh = new THREE.Mesh(coreGeo, this.coreMat);
    this.fluxGroup.add(this.coreMesh);

    // Outer plasma energy sheath
    const sheathGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 16);
    sheathGeo.rotateX(Math.PI / 2);
    this.sheathMat = new THREE.MeshStandardMaterial({
      color: 0x00f2fe,
      emissive: 0x00f2fe,
      emissiveIntensity: 0.8,
      transparent: true,
      opacity: 0.7,
      roughness: 0.2
    });
    this.sheathMesh = new THREE.Mesh(sheathGeo, this.sheathMat);
    this.fluxGroup.add(this.sheathMesh);

    // 4 Pulsating Chromodynamic rings sliding along the flux tube
    this.fluxRings = [];
    const ringGeo = new THREE.TorusGeometry(0.026, 0.004, 8, 20);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x00f2fe, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(ringGeo, ringMat.clone());
      this.fluxGroup.add(ring);
      this.fluxRings.push(ring);
    }

    // Shockwave Ring for Gluon Snap
    const shockGeo = new THREE.RingGeometry(0.01, 0.04, 32);
    this.shockMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0
    });
    this.shockwaveRing = new THREE.Mesh(shockGeo, this.shockMat);
    this.shockwaveRing.visible = false;
    this.group.add(this.shockwaveRing);

    // Spark Burst Particle System
    const sparkCount = 80;
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPos = new Float32Array(sparkCount * 3);
    const sparkCols = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      sparkCols[i * 3] = 1.0;
      sparkCols[i * 3 + 1] = 0.85;
      sparkCols[i * 3 + 2] = 0.3;
    }
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCols, 3));
    this.sparkMat = new THREE.PointsMaterial({
      size: 0.022,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.sparkParticles = new THREE.Points(sparkGeo, this.sparkMat);
    this.sparkParticles.visible = false;
    this.group.add(this.sparkParticles);
  }

  // ---------------------------------------------------------------------------
  // 3. Floating Holographic Tension HUD
  // ---------------------------------------------------------------------------
  buildTensionHUD() {
    this.tensionCanvas = document.createElement('canvas');
    this.tensionCanvas.width = 512;
    this.tensionCanvas.height = 140;
    this.tensionCtx = this.tensionCanvas.getContext('2d');
    this.tensionTexture = new THREE.CanvasTexture(this.tensionCanvas);

    const hudGeo = new THREE.PlaneGeometry(0.38, 0.10);
    const hudMat = new THREE.MeshBasicMaterial({
      map: this.tensionTexture,
      transparent: true,
      depthTest: false,
      side: THREE.DoubleSide
    });
    this.tensionMesh = new THREE.Mesh(hudGeo, hudMat);
    this.tensionMesh.position.set(0, 0.42, 0.08);
    this.tensionMesh.visible = false;
    this.group.add(this.tensionMesh);
  }

  updateTensionHUD(tension01, gev, statusText, colorHex) {
    const ctx = this.tensionCtx;
    ctx.clearRect(0, 0, 512, 140);

    // Glowing background container
    ctx.fillStyle = 'rgba(6, 12, 28, 0.88)';
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(8, 8, 496, 124, 16);
    else ctx.rect(8, 8, 496, 124);
    ctx.fill();
    ctx.stroke();

    // Title / Status
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = colorHex;
    ctx.textAlign = 'center';
    ctx.fillText(statusText, 256, 42);

    // Energy Readout
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`FIELD ENERGY: ${gev.toFixed(2)} GeV  •  TENSION: ${Math.round(tension01 * 100)}%`, 256, 74);

    // Progress bar frame
    const barX = 40;
    const barY = 92;
    const barW = 432;
    const barH = 18;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.fillRect(barX, barY, barW, barH);

    // Filled tension bar with gradient
    const fillW = Math.max(0, Math.min(barW, barW * tension01));
    ctx.fillStyle = colorHex;
    ctx.fillRect(barX, barY, fillW, barH);

    // Outer border on bar
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX, barY, barW, barH);

    this.tensionTexture.needsUpdate = true;
  }

  // ---------------------------------------------------------------------------
  // 4. Floating Stage Headers & Nucleon Badges
  // ---------------------------------------------------------------------------
  buildStageHeaders() {
    // Top banner instruction
    this.topBanner = this.createBadgeSprite(
      '✦ SUBATOMIC SCALE (10⁻¹⁸ m) • CONFINEMENT TEST ✦',
      'Pinch & pull a Quark to stretch the Gluon Field and test Asymptotic Freedom!',
      '#00f2fe',
      0.65,
      0.15
    );
    this.topBanner.position.set(0, 0.58, 0);
    this.group.add(this.topBanner);

    // Proton badge (Left)
    this.protonBadge = this.createBadgeSprite(
      'PROTON (uud)',
      '2 Up (+2/3e) + 1 Down (-1/3e)  •  Net: +1e',
      '#10b981',
      0.34,
      0.09
    );
    this.protonBadge.position.set(-0.24, -0.32, 0.1);
    this.group.add(this.protonBadge);

    // Neutron badge (Right)
    this.neutronBadge = this.createBadgeSprite(
      'NEUTRON (udd)',
      '1 Up (+2/3e) + 2 Down (-1/3e)  •  Net: 0e',
      '#38bdf8',
      0.34,
      0.09
    );
    this.neutronBadge.position.set(0.24, -0.32, 0.1);
    this.group.add(this.neutronBadge);
  }

  createBadgeSprite(title, sub, colorStr, width3d, height3d) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 140;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = 'rgba(7, 15, 32, 0.90)';
    ctx.strokeStyle = colorStr;
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(8, 8, 496, 124, 20);
    else ctx.rect(8, 8, 496, 124);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = colorStr;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 45);

    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(sub, 256, 92);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(width3d, height3d, 1);
    return sprite;
  }

  // ---------------------------------------------------------------------------
  // 5. Load and Enhance Quark GLTF Model
  // ---------------------------------------------------------------------------
  loadQuarkModel() {
    try {
      const loader = new GLTFLoader();
      loader.load('./models/Quark.glb', (gltf) => {
        this.model = gltf.scene;
        // Scale to 0.09 so each nucleon is ~0.36m wide - comfortable for VR & desktop
        this.modelScale = 0.09;
        this.model.scale.setScalar(this.modelScale);
        this.model.position.set(0, 0, 0);

        this.model.traverse((child) => {
          if (/plane|floor|studio|background/i.test(child.name)) {
            child.visible = false;
            return;
          }

          // Translucent Forcefield Boundaries (Proton & Neutron outer spheres)
          if (/outer sphere/i.test(child.name)) {
            child.raycast = () => {}; // Never block raycasting so quarks can be pinched directly
            if (child.material) {
              const isProton = /proton/i.test(child.name);
              child.material = new THREE.MeshStandardMaterial({
                color: isProton ? 0x00f2fe : 0x94a3b8,
                emissive: isProton ? 0x00f2fe : 0x64748b,
                emissiveIntensity: 0.25,
                roughness: 0.15,
                metalness: 0.6,
                transparent: true,
                opacity: 0.22,
                depthWrite: false,
                side: THREE.DoubleSide
              });
            }
            return;
          }

          // Strong Force Helical Strands (Gluon coils inside the nucleons)
          if (/helical strand/i.test(child.name)) {
            if (child.material) {
              child.material = new THREE.MeshStandardMaterial({
                color: 0x00f2fe,
                emissive: 0x00f2fe,
                emissiveIntensity: 0.75,
                roughness: 0.2,
                metalness: 0.4
              });
            }
            return;
          }

          // Individual Quarks
          if (/quark/i.test(child.name)) {
            const isUp = /quark 1|quark 2/i.test(child.name) && !/neutron quark 2/i.test(child.name);
            const isProton = /proton/i.test(child.name);
            const qColor = isUp ? 0x10b981 : 0x3b82f6; // Up = Emerald Green, Down = Blue
            const qEmissive = isUp ? 0x059669 : 0x1d4ed8;
            const qFlavor = isUp ? 'u' : 'd';
            const qCharge = isUp ? '+2/3e' : '-1/3e';
            const qTitle = `${isUp ? 'Up' : 'Down'} Quark (${qFlavor}, ${qCharge})`;

            child.material = new THREE.MeshStandardMaterial({
              color: qColor,
              emissive: qEmissive,
              emissiveIntensity: 0.85,
              roughness: 0.25,
              metalness: 0.3
            });

            // Store local rest position & nucleon center (in model space)
            const nucleonCenter = isProton ? new THREE.Vector3(-2.35, 0, 0) : new THREE.Vector3(2.35, 0, 0);
            child.userData = {
              name: qTitle,
              flavor: qFlavor,
              charge: qCharge,
              colorHex: isUp ? '#10b981' : '#38bdf8',
              isProton,
              nucleonCenter,
              restPos: child.position.clone(),
              baseScale: 1.0,
              isInteractive: true,
              isQuark: true,
              onHoverStart: () => {
                if (this.activeQuark !== child) {
                  child.scale.setScalar(child.userData.baseScale * 1.25);
                }
              },
              onHoverEnd: () => {
                if (this.activeQuark !== child) {
                  child.scale.setScalar(child.userData.baseScale);
                }
              },
              onPinchGrab: () => {
                this.startQuarkDrag(child);
              },
              onDrag: (dx, dy) => {
                this.handleQuarkDragDesktop(child, dx, dy);
              },
              onPinchDrag: (deltaMove) => {
                this.handleQuarkDragVR(child, deltaMove);
              },
              onRelease: () => {
                this.releaseQuark(child);
              },
              onPinchRelease: () => {
                this.releaseQuark(child);
              }
            };

            // Badge floating above the quark
            const qBadge = this.createQuarkTagSprite(qFlavor, qCharge, isUp ? '#10b981' : '#38bdf8');
            qBadge.position.set(0, 0.65, 0);
            child.add(qBadge);

            this.quarks.push(child);
            this.interactables.push(child);
          }
        });

        this.modelGroup.add(this.model);
      }, undefined, (err) => {
        console.warn('Quark.glb load error:', err);
      });
    } catch (e) {
      console.warn('Error loading Quark.glb:', e);
    }
  }

  createQuarkTagSprite(flavor, charge, colorStr) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = 'rgba(7, 15, 30, 0.88)';
    ctx.strokeStyle = colorStr;
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(4, 4, 120, 56, 12);
    else ctx.rect(4, 4, 120, 56);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${flavor} (${charge})`, 64, 32);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(0.65, 0.32, 1);
    return sprite;
  }

  // ---------------------------------------------------------------------------
  // 6. Interactive Drag & Stretch Mechanics
  // ---------------------------------------------------------------------------
  startQuarkDrag(quark) {
    if (this.isSnapped) return;
    this.activeQuark = quark;
    this.fluxGroup.visible = true;
    this.tensionMesh.visible = true;
    audio.startGluonTension();
    audio.playPinch();
  }

  handleQuarkDragDesktop(quark, dx, dy) {
    if (this.isSnapped) return;
    if (!this.activeQuark) {
      this.startQuarkDrag(quark);
    }
    if (this.activeQuark !== quark) return;

    // Convert screen movement to local model space displacement
    // Model scale is 0.09, so 1 pixel is ~0.03 local units
    const factor = 0.026;
    quark.position.x += dx * factor;
    quark.position.y -= dy * factor;

    this.processQuarkTension(quark);
  }

  handleQuarkDragVR(quark, deltaMove) {
    if (this.isSnapped) return;
    if (!this.activeQuark) {
      this.startQuarkDrag(quark);
    }
    if (this.activeQuark !== quark) return;

    // Convert world deltaMove to local model space
    const localDelta = deltaMove.clone().divideScalar(this.modelScale || 0.09);
    quark.position.add(localDelta);

    this.processQuarkTension(quark);
  }

  processQuarkTension(quark) {
    const dist = quark.position.distanceTo(quark.userData.restPos);
    // Threshold in local model units: 2.7 units (~0.24 meters in VR)
    const maxStretch = 2.7;
    const tension01 = Math.min(1.0, dist / maxStretch);
    const gevEnergy = 0.15 + tension01 * 1.15; // 0.15 GeV to 1.30 GeV

    audio.updateGluonTension(tension01);

    // Dynamic tension colors & jitter
    let colorHex = '#00f2fe';
    let statusText = 'GLUON TENSION: LOW';
    let tubeColor = 0x00f2fe;

    if (tension01 < 0.38) {
      colorHex = '#00f2fe';
      statusText = 'GLUON TENSION: LOW (Rest)';
      tubeColor = 0x00f2fe;
    } else if (tension01 < 0.72) {
      colorHex = '#f59e0b';
      statusText = 'ASYMPTOTIC FREEDOM: BREAKING';
      tubeColor = 0xf59e0b;
      // High-frequency jitter
      quark.position.x += (Math.random() - 0.5) * 0.035;
      quark.position.y += (Math.random() - 0.5) * 0.035;
    } else {
      colorHex = '#ef4444';
      statusText = 'CRITICAL VACUUM TENSION!';
      tubeColor = 0xef4444;
      // Violent jitter
      quark.position.x += (Math.random() - 0.5) * 0.07;
      quark.position.y += (Math.random() - 0.5) * 0.07;
    }

    this.sheathMat.color.setHex(tubeColor);
    this.sheathMat.emissive.setHex(tubeColor);
    this.sheathMat.emissiveIntensity = 0.8 + tension01 * 1.5;

    // Update 3D Flux Tube mesh between rest position and current dragged quark position
    this.updateFluxTubeGeometry(quark.userData.restPos, quark.position, tension01);

    // Update Floating HUD
    this.updateTensionHUD(tension01, gevEnergy, statusText, colorHex);

    // CHECK FOR CLIMAX: Gluon Snap & Meson Birth ($E = mc²)
    if (tension01 >= 1.0) {
      this.triggerGluonSnap(quark);
    }
  }

  updateFluxTubeGeometry(startLocal, endLocal, tension01) {
    // Transform start & end points from model space to quantum group space
    const start = startLocal.clone().multiplyScalar(this.modelScale);
    const end = endLocal.clone().multiplyScalar(this.modelScale);

    const length = start.distanceTo(end);
    if (length < 0.005) {
      this.fluxGroup.visible = false;
      return;
    }
    this.fluxGroup.visible = true;

    // Position and orient cylinder between start and end
    const mid = start.clone().lerp(end, 0.5);
    this.coreMesh.position.copy(mid);
    this.coreMesh.scale.set(1 + tension01 * 0.8, 1 + tension01 * 0.8, length);
    this.coreMesh.lookAt(end);

    this.sheathMesh.position.copy(mid);
    this.sheathMesh.scale.set(1 + tension01 * 1.2, 1 + tension01 * 1.2, length);
    this.sheathMesh.lookAt(end);

    // Position sliding chromodynamic rings
    this.fluxRings.forEach((ring, idx) => {
      const frac = ((this.time * 2.8 + idx * 0.25) % 1.0);
      const ringPos = start.clone().lerp(end, frac);
      ring.position.copy(ringPos);
      ring.lookAt(end);
      const ringScale = 1.0 + Math.sin(frac * Math.PI) * 0.6 * tension01;
      ring.scale.set(ringScale, ringScale, 1.0);
    });
  }

  releaseQuark(quark) {
    if (this.isSnapped) return;
    if (this.activeQuark === quark) {
      this.activeQuark = null;
      audio.stopGluonTension();

      // Elastic snapback animation
      audio.playElasticSnap();
      this.springQuark = quark;
      this.springStart.copy(quark.position);
      this.springTarget.copy(quark.userData.restPos);
      this.springTime = 0;
    }
  }

  // ---------------------------------------------------------------------------
  // 7. THE CLIMAX: Gluon Snap & Meson Birth (E = mc²)
  // ---------------------------------------------------------------------------
  triggerGluonSnap(quark) {
    this.isSnapped = true;
    this.activeQuark = null;
    audio.playGluonSnap();

    // Snap point in group coordinates
    const snapPointModel = quark.userData.restPos.clone().lerp(quark.position, 0.52);
    const snapPoint = snapPointModel.clone().multiplyScalar(this.modelScale);

    // 1. Hide the stretched flux tube
    this.fluxGroup.visible = false;

    // 2. Expanding energetic shockwave ring
    this.shockwaveRing.visible = true;
    this.shockwaveRing.position.copy(snapPoint);
    this.shockwaveRing.scale.setScalar(0.2);
    this.shockMat.opacity = 0.95;
    this.shockMat.color.setHex(0xffffff);

    // 3. Radial Particle Spark Shower
    this.sparkParticles.visible = true;
    this.sparkMat.opacity = 1.0;
    const sparkPos = this.sparkParticles.geometry.attributes.position.array;
    this.sparkVelocities = [];

    for (let i = 0; i < 80; i++) {
      sparkPos[i * 3] = snapPoint.x;
      sparkPos[i * 3 + 1] = snapPoint.y;
      sparkPos[i * 3 + 2] = snapPoint.z;

      // Random spherical velocity
      const phi = Math.random() * Math.PI * 2;
      const theta = Math.acos(2 * Math.random() - 1);
      const speed = 0.6 + Math.random() * 1.4;
      this.sparkVelocities.push(new THREE.Vector3(
        speed * Math.sin(theta) * Math.cos(phi),
        speed * Math.sin(theta) * Math.sin(phi),
        speed * Math.cos(theta)
      ));
    }
    this.sparkParticles.geometry.attributes.position.needsUpdate = true;

    // 4. Create Materialized Antiquark & Meson (E = mc²)
    this.spawnMesonPair(quark, snapPoint);

    // 5. Update HUD to celebrate Pair Production
    this.updateTensionHUD(1.0, 1.42, 'E = mc² SNAP! MESON BORN!', '#d946ef');

    // 6. Audio chime & Cosmo Guide Reaction
    setTimeout(() => {
      audio.playMesonBorn();
      if (window.__cosmoGuide) {
        window.__cosmoGuide.pokeCosmo();
      }
    }, 180);

    // 7. Auto-Reset after 3.8 seconds
    this.snapTimer = 3.8;
  }

  spawnMesonPair(quark, snapPoint) {
    if (this.mesonGroup) {
      this.group.remove(this.mesonGroup);
    }
    this.mesonGroup = new THREE.Group();
    this.group.add(this.mesonGroup);

    // Meson Antiquark Sphere (q̄)
    const antiGeo = new THREE.SphereGeometry(0.035, 24, 24);
    const antiMat = new THREE.MeshStandardMaterial({
      color: 0xd946ef,
      emissive: 0xc026d3,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.3
    });
    this.antiQuarkMesh = new THREE.Mesh(antiGeo, antiMat);

    // Position antiquark right beside the pulled quark
    const quarkWorld = quark.position.clone().multiplyScalar(this.modelScale);
    const antiPos = quarkWorld.clone().add(new THREE.Vector3(-0.065, 0.03, 0));
    this.antiQuarkMesh.position.copy(antiPos);
    this.mesonGroup.add(this.antiQuarkMesh);

    // Glowing bond between the pulled quark and the new antiquark
    const bondGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.065, 12);
    bondGeo.rotateZ(Math.PI / 2);
    const bondMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const bondMesh = new THREE.Mesh(bondGeo, bondMat);
    bondMesh.position.copy(quarkWorld).lerp(antiPos, 0.5);
    this.mesonGroup.add(bondMesh);

    // Floating celebratory banner
    const mesonBanner = this.createBadgeSprite(
      'MESON BORN (q + q̄)',
      'E = mc²: Gluon energy materialized a new Quark-Antiquark pair!',
      '#d946ef',
      0.48,
      0.12
    );
    mesonBanner.position.copy(quarkWorld).add(new THREE.Vector3(0, 0.12, 0.05));
    this.mesonGroup.add(mesonBanner);
  }

  resetConfinementStage() {
    this.isSnapped = false;
    this.tensionMesh.visible = false;
    this.shockwaveRing.visible = false;
    this.sparkParticles.visible = false;

    // Dissolve Meson
    if (this.mesonGroup) {
      this.group.remove(this.mesonGroup);
      this.mesonGroup = null;
    }

    // Reset all quarks back to their exact rest positions
    this.quarks.forEach((q) => {
      q.position.copy(q.userData.restPos);
    });

    audio.playChirp('happy');
  }

  getInteractables() {
    return this.interactables;
  }

  // ---------------------------------------------------------------------------
  // 8. Animation & Per-Frame Update Loop
  // ---------------------------------------------------------------------------
  update(delta) {
    if (!this.group.visible) return;
    this.time += delta;

    // 1. Quantum Foam Brownian Drift & Pulse
    if (this.foamPoints && this.foamBasePositions) {
      const pos = this.foamPoints.geometry.attributes.position.array;
      for (let i = 0; i < this.foamCount; i++) {
        const base = this.foamBasePositions[i];
        pos[i * 3] = base.x + Math.sin(this.time * 1.8 + i) * 0.015;
        pos[i * 3 + 1] = base.y + Math.cos(this.time * 2.1 + i * 1.6) * 0.015;
        pos[i * 3 + 2] = base.z + Math.sin(this.time * 1.4 + i * 2.2) * 0.015;
      }
      this.foamPoints.geometry.attributes.position.needsUpdate = true;
    }

    // 2. Slow subtle majestic rotation of the nucleon cluster (when not dragging)
    if (this.model && !this.activeQuark && !this.isSnapped) {
      this.model.rotation.y += delta * 0.25;
      this.model.rotation.x = Math.sin(this.time * 0.6) * 0.08;
    }

    // 3. Elastic Snapback animation (when released before breaking threshold)
    if (this.springQuark) {
      this.springTime += delta;
      const t = this.springTime;
      const decay = Math.exp(-14 * t);
      const osc = Math.cos(26 * t);
      this.springQuark.position.lerpVectors(this.springTarget, this.springStart, decay * osc);

      // Keep updating flux tube while spring snapping back
      const dist = this.springQuark.position.distanceTo(this.springTarget);
      if (dist > 0.05) {
        this.updateFluxTubeGeometry(this.springTarget, this.springQuark.position, Math.min(1, dist / 2.5));
      } else {
        this.fluxGroup.visible = false;
        this.tensionMesh.visible = false;
      }

      if (t > 0.45) {
        this.springQuark.position.copy(this.springTarget);
        this.springQuark = null;
        this.fluxGroup.visible = false;
        this.tensionMesh.visible = false;
      }
    }

    // 4. Climax FX Animation (Shockwave & Spark particles)
    if (this.isSnapped) {
      // Shockwave expansion
      if (this.shockwaveRing && this.shockwaveRing.visible) {
        this.shockwaveRing.scale.addScalar(delta * 2.6);
        this.shockMat.opacity = Math.max(0, this.shockMat.opacity - delta * 1.8);
        if (this.shockMat.opacity <= 0.01) {
          this.shockwaveRing.visible = false;
        }
      }

      // Spark particles deceleration & fade
      if (this.sparkParticles && this.sparkParticles.visible) {
        const sparkPos = this.sparkParticles.geometry.attributes.position.array;
        for (let i = 0; i < this.sparkVelocities.length; i++) {
          const vel = this.sparkVelocities[i];
          sparkPos[i * 3] += vel.x * delta;
          sparkPos[i * 3 + 1] += vel.y * delta;
          sparkPos[i * 3 + 2] += vel.z * delta;
          vel.multiplyScalar(0.92); // Drag
        }
        this.sparkParticles.geometry.attributes.position.needsUpdate = true;
        this.sparkMat.opacity = Math.max(0, this.sparkMat.opacity - delta * 0.6);
      }

      // Meson gentle pulse
      if (this.mesonGroup) {
        const pulse = 1.0 + Math.sin(this.time * 6.0) * 0.08;
        this.antiQuarkMesh.scale.setScalar(pulse);
      }

      // Countdown to reset
      this.snapTimer -= delta;
      if (this.snapTimer <= 0) {
        this.resetConfinementStage();
      }
    }
  }
}
