import * as THREE from 'three';
import { audio } from '../audio.js';

// Watson-Crick Base Palette matching the 3D DNA Model
const BASE_COLORS = {
  A: 0xff4757, // Adenine - Coral Red (Purine)
  T: 0xffa502, // Thymine - Amber Gold (Pyrimidine)
  C: 0x00d2d3, // Cytosine - Cyan Blue (Pyrimidine)
  G: 0x2ed573, // Guanine - Emerald Green (Purine)
};

const BASE_NAMES = {
  A: { name: 'Adenine', type: 'Purine (2 Rings)', formula: 'C₅H₅N₅' },
  T: { name: 'Thymine', type: 'Pyrimidine (1 Ring)', formula: 'C₅H₆N₂O₂' },
  C: { name: 'Cytosine', type: 'Pyrimidine (1 Ring)', formula: 'C₄H₅N₃O' },
  G: { name: 'Guanine', type: 'Purine (2 Rings)', formula: 'C₅H₅N₅O' },
};

// Antiparallel Strand Colors
const STRAND_COLORS = {
  strand1: 0x7c4dff, // 5' to 3' - Vivid Purple/Indigo
  strand2: 0x00b4d8, // 3' to 5' - Vivid Cyan/Blue
};

// Authentic B-DNA sequence of complementary base pairs
const DNA_SEQUENCE = [
  ['A', 'T'], ['G', 'C'], ['C', 'G'], ['T', 'A'],
  ['A', 'T'], ['C', 'G'], ['G', 'C'], ['A', 'T'],
  ['T', 'A'], ['G', 'C'], ['A', 'T'], ['C', 'G'],
  ['G', 'C'], ['T', 'A'], ['A', 'T'], ['C', 'G'],
  ['T', 'A'], ['G', 'C'], ['A', 'T'], ['G', 'C'],
  ['C', 'G'], ['T', 'A'], ['A', 'T'], ['C', 'G'],
  ['G', 'C'], ['A', 'T'], ['T', 'A'], ['C', 'G'],
  ['A', 'T'], ['G', 'C'], ['T', 'A'], ['C', 'G'],
  ['G', 'C'], ['A', 'T'], ['C', 'G'], ['T', 'A'],
  ['A', 'T'], ['G', 'C'], ['C', 'G'], ['T', 'A'],
  ['T', 'A'], ['G', 'C'], ['A', 'T'], ['C', 'G'],
  ['G', 'C'], ['T', 'A'], ['A', 'T'], ['C', 'G']
];

function orientCylinder(mesh, p1, p2) {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  mesh.scale.set(1, Math.max(0.0001, len), 1);
  mesh.position.copy(p1).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
}

function createBaseLetterSprite(letter, hexColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  ctx.beginPath();
  ctx.arc(64, 64, 48, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10, 14, 23, 0.88)';
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = typeof hexColor === 'number' ? '#' + hexColor.toString(16).padStart(6, '0') : hexColor;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 64, 66);

  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  return new THREE.Sprite(material);
}

function createTerminalSprite(text, hexColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 160, 80);

  ctx.fillStyle = 'rgba(10, 14, 23, 0.92)';
  ctx.strokeStyle = typeof hexColor === 'number' ? '#' + hexColor.toString(16).padStart(6, '0') : hexColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(8, 8, 144, 64, 16);
  else ctx.rect(8, 8, 144, 64);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 80, 42);

  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  return new THREE.Sprite(material);
}

export class MoleculeStage {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.time = 0;
    this.interactables = [];

    this.group.position.set(0, 1.25, -0.85);
    this.scene.add(this.group);

    // Interactive State matching DNA Model
    this.rotationSpeed = 1.0;
    this.isPaused = false;
    this.rotationDirection = 1;
    this.helicalTurns = 2.5;
    this.visStyle = 'detailed'; // 'detailed' | 'simplified'
    this.showAntiparallel = true;
    this.showHBonds = true;
    this.showLabels = true;
    this.showGrooves = true;
    this.filteredBase = null;
    this.hoveredRung = null;
    this.lockedRung = null;

    // Geometric Parameters scaled for Cosmic Zoom XR scene
    this.dnaRadius = 0.15;
    this.dnaHeight = 0.88;
    this.dnaSamples = 200;

    // Groups & Meshes
    this.dnaRoot = new THREE.Group();
    this.backbonesGroup = new THREE.Group();
    this.rungsGroup = new THREE.Group();
    this.antiparallelGroup = new THREE.Group();
    this.rungMeshes = [];

    this.dnaRoot.add(this.backbonesGroup, this.rungsGroup, this.antiparallelGroup);
    this.group.add(this.dnaRoot);

    // Raycaster for hover/click interaction
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    this.vrInteractables = [];
    this.rungInteractables = [];

    this.buildDNA();
    this.setupDOMBindings();
    this.buildVRControlPanel();
  }

  buildDNA() {
    // Clear old children
    const clearGroup = (g) => {
      while (g.children.length > 0) {
        const c = g.children[0];
        if (c.geometry) c.geometry.dispose();
        if (c.material) {
          if (Array.isArray(c.material)) c.material.forEach(m => m.dispose());
          else c.material.dispose();
        }
        g.remove(c);
      }
    };

    clearGroup(this.backbonesGroup);
    clearGroup(this.rungsGroup);
    clearGroup(this.antiparallelGroup);
    this.rungMeshes = [];
    this.hoveredRung = null;
    this.lockedRung = null;

    const H = this.dnaHeight;
    const R = this.dnaRadius;
    const totalAngle = this.helicalTurns * Math.PI * 2;
    // B-DNA asymmetric grooves: Major (~216°) and Minor (~144°) or symmetric 180°
    const strandAngleOffset = this.showGrooves ? (144 / 180) * Math.PI : Math.PI;
    const bpCount = Math.round(this.helicalTurns * 10.4);

    this.buildBackbones(H, R, totalAngle, strandAngleOffset);
    this.buildBasePairs(H, R, totalAngle, strandAngleOffset, bpCount);
    this.buildAntiparallelIndicators(H, R, totalAngle, strandAngleOffset);
    this.applyVisualizationStyle();
    this.updateMetricsUI(bpCount);
  }

  buildBackbones(H, R, totalAngle, strandAngleOffset) {
    const samples = this.dnaSamples;
    const pointsStrand1 = [];
    const pointsStrand2 = [];

    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const y = -H / 2 + t * H;
      const theta = (t - 0.5) * totalAngle;

      // Strand 1 (5' to 3')
      const x1 = R * Math.cos(theta);
      const z1 = R * Math.sin(theta);
      pointsStrand1.push(new THREE.Vector3(x1, y, z1));

      // Strand 2 (3' to 5' - Antiparallel with groove offset)
      const x2 = R * Math.cos(theta + strandAngleOffset);
      const z2 = R * Math.sin(theta + strandAngleOffset);
      pointsStrand2.push(new THREE.Vector3(x2, y, z2));
    }

    const curve1 = new THREE.CatmullRomCurve3(pointsStrand1);
    const curve2 = new THREE.CatmullRomCurve3(pointsStrand2);

    const tubeGeo1 = new THREE.TubeGeometry(curve1, 140, 0.010, 12, false);
    const tubeGeo2 = new THREE.TubeGeometry(curve2, 140, 0.010, 12, false);

    const matStrand1 = new THREE.MeshStandardMaterial({
      color: STRAND_COLORS.strand1,
      roughness: 0.25,
      metalness: 0.35,
      emissive: STRAND_COLORS.strand1,
      emissiveIntensity: 0.28
    });
    const matStrand2 = new THREE.MeshStandardMaterial({
      color: STRAND_COLORS.strand2,
      roughness: 0.25,
      metalness: 0.35,
      emissive: STRAND_COLORS.strand2,
      emissiveIntensity: 0.28
    });

    const mesh1 = new THREE.Mesh(tubeGeo1, matStrand1);
    const mesh2 = new THREE.Mesh(tubeGeo2, matStrand2);
    mesh1.name = 'Strand_1_5to3';
    mesh2.name = 'Strand_2_3to5';

    this.backbonesGroup.add(mesh1, mesh2);

    // Phosphate Group Beads along backbones
    const beadGeo = new THREE.SphereGeometry(0.008, 10, 10);
    const beadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.2,
      metalness: 0.7,
      emissive: 0x8899aa,
      emissiveIntensity: 0.25
    });

    const beadStep = Math.max(2, Math.floor(samples / (this.helicalTurns * 16)));
    for (let i = 0; i <= samples; i += beadStep) {
      const b1 = new THREE.Mesh(beadGeo, beadMat);
      b1.position.copy(pointsStrand1[i]);
      this.backbonesGroup.add(b1);

      const b2 = new THREE.Mesh(beadGeo, beadMat);
      b2.position.copy(pointsStrand2[i]);
      this.backbonesGroup.add(b2);
    }
  }

  buildBasePairs(H, R, totalAngle, strandAngleOffset, count) {
    this.rungInteractables = [];
    const baseCylGeo = new THREE.CylinderGeometry(0.006, 0.006, 1.0, 10);
    const bondCylGeo = new THREE.CylinderGeometry(0.0016, 0.0016, 1.0, 6);
    const beadGeo = new THREE.SphereGeometry(0.0075, 8, 8);

    const hBondMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.85 });

    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const y = -H / 2 + t * H;
      const theta = (t - 0.5) * totalAngle;

      const P1 = new THREE.Vector3(R * Math.cos(theta), y, R * Math.sin(theta));
      const P2 = new THREE.Vector3(R * Math.cos(theta + strandAngleOffset), y, R * Math.sin(theta + strandAngleOffset));

      const [base1, base2] = DNA_SEQUENCE[i % DNA_SEQUENCE.length];
      const isAT = (base1 === 'A' && base2 === 'T') || (base1 === 'T' && base2 === 'A');
      const hBondCount = isAT ? 2 : 3;

      const rungGroup = new THREE.Group();
      rungGroup.userData = {
        index: i + 1,
        base1,
        base2,
        isAT,
        hBondCount,
        angleDeg: (((theta * 180 / Math.PI) % 360 + 360) % 360).toFixed(1),
        pos1: P1,
        pos2: P2
      };

      const dir = new THREE.Vector3().subVectors(P2, P1);
      const totalLen = dir.length();
      const unitDir = dir.clone().normalize();
      const midpoint = new THREE.Vector3().addVectors(P1, P2).multiplyScalar(0.5);

      const gapWidth = 0.026;
      const baseLen = (totalLen - gapWidth) / 2;

      // Base 1 Cylinder
      const matBase1 = new THREE.MeshStandardMaterial({
        color: BASE_COLORS[base1],
        roughness: 0.35,
        metalness: 0.25,
        emissive: BASE_COLORS[base1],
        emissiveIntensity: 0.3
      });
      const meshBase1 = new THREE.Mesh(baseCylGeo, matBase1);
      orientCylinder(meshBase1, P1, new THREE.Vector3().copy(P1).addScaledVector(unitDir, baseLen));
      meshBase1.userData = { parentRung: rungGroup, base: base1 };
      rungGroup.add(meshBase1);

      // Base 2 Cylinder
      const matBase2 = new THREE.MeshStandardMaterial({
        color: BASE_COLORS[base2],
        roughness: 0.35,
        metalness: 0.25,
        emissive: BASE_COLORS[base2],
        emissiveIntensity: 0.3
      });
      const meshBase2 = new THREE.Mesh(baseCylGeo, matBase2);
      orientCylinder(meshBase2, new THREE.Vector3().copy(P2).addScaledVector(unitDir, -baseLen), P2);
      meshBase2.userData = { parentRung: rungGroup, base: base2 };
      rungGroup.add(meshBase2);

      // Atom Beads at base centers
      const b1 = new THREE.Mesh(beadGeo, matBase1);
      b1.position.copy(P1).addScaledVector(unitDir, baseLen * 0.5);
      const b2 = new THREE.Mesh(beadGeo, matBase2);
      b2.position.copy(P2).addScaledVector(unitDir, -baseLen * 0.5);
      rungGroup.add(b1, b2);

      // Hydrogen Bonds (2 for A=T, 3 for C≡G)
      const hBondsGroup = new THREE.Group();
      hBondsGroup.name = 'HBonds';
      const halfGap = gapWidth * 0.5;
      const spacing = 0.0055;
      const startY = -((hBondCount - 1) * spacing) * 0.5;

      for (let b = 0; b < hBondCount; b++) {
        const yOff = startY + b * spacing;
        const hStart = new THREE.Vector3().copy(midpoint).addScaledVector(unitDir, -halfGap);
        hStart.y += yOff;
        const hEnd = new THREE.Vector3().copy(midpoint).addScaledVector(unitDir, halfGap);
        hEnd.y += yOff;

        const bondMesh = new THREE.Mesh(bondCylGeo, hBondMat);
        orientCylinder(bondMesh, hStart, hEnd);
        hBondsGroup.add(bondMesh);
      }
      rungGroup.add(hBondsGroup);

      // 3D Badges (A, T, C, G)
      const label1 = createBaseLetterSprite(base1, BASE_COLORS[base1]);
      label1.position.copy(P1).addScaledVector(unitDir, baseLen * 0.5).add(new THREE.Vector3(0, 0.016, 0));
      label1.scale.set(0.038, 0.038, 0.038);
      label1.name = 'BaseLabel';

      const label2 = createBaseLetterSprite(base2, BASE_COLORS[base2]);
      label2.position.copy(P2).addScaledVector(unitDir, -baseLen * 0.5).add(new THREE.Vector3(0, 0.016, 0));
      label2.scale.set(0.038, 0.038, 0.038);
      label2.name = 'BaseLabel';

      rungGroup.add(label1, label2);

      // Raycast Hit Box
      const hitBoxGeo = new THREE.CylinderGeometry(0.016, 0.016, totalLen, 8);
      const hitBoxMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitBox = new THREE.Mesh(hitBoxGeo, hitBoxMat);
      orientCylinder(hitBox, P1, P2);
      hitBox.userData = {
        parentRung: rungGroup,
        isInteractive: true,
        name: `Base Pair ${i + 1}: ${base1}-${base2}`,
        onPinchGrab: () => {
          this.selectRung(rungGroup);
          audio.playClick();
        }
      };
      rungGroup.add(hitBox);
      this.rungMeshes.push(hitBox);
      this.rungInteractables.push(hitBox);

      this.rungsGroup.add(rungGroup);
    }
  }

  buildAntiparallelIndicators(H, R, totalAngle, strandAngleOffset) {
    // Strand 1: 5' (bottom) to 3' (top)
    const thetaBottom1 = -0.5 * totalAngle;
    const p1Bottom = new THREE.Vector3(R * Math.cos(thetaBottom1), -H / 2 - 0.05, R * Math.sin(thetaBottom1));
    const badge5_1 = createTerminalSprite("5'", STRAND_COLORS.strand1);
    badge5_1.position.copy(p1Bottom);
    badge5_1.scale.set(0.065, 0.032, 0.032);

    const thetaTop1 = 0.5 * totalAngle;
    const p1Top = new THREE.Vector3(R * Math.cos(thetaTop1), H / 2 + 0.05, R * Math.sin(thetaTop1));
    const badge3_1 = createTerminalSprite("3'", STRAND_COLORS.strand1);
    badge3_1.position.copy(p1Top);
    badge3_1.scale.set(0.065, 0.032, 0.032);

    // Strand 2: 3' (bottom) to 5' (top)
    const thetaBottom2 = -0.5 * totalAngle + strandAngleOffset;
    const p2Bottom = new THREE.Vector3(R * Math.cos(thetaBottom2), -H / 2 - 0.05, R * Math.sin(thetaBottom2));
    const badge3_2 = createTerminalSprite("3'", STRAND_COLORS.strand2);
    badge3_2.position.copy(p2Bottom);
    badge3_2.scale.set(0.065, 0.032, 0.032);

    const thetaTop2 = 0.5 * totalAngle + strandAngleOffset;
    const p2Top = new THREE.Vector3(R * Math.cos(thetaTop2), H / 2 + 0.05, R * Math.sin(thetaTop2));
    const badge5_2 = createTerminalSprite("5'", STRAND_COLORS.strand2);
    badge5_2.position.copy(p2Top);
    badge5_2.scale.set(0.065, 0.032, 0.032);

    // Direction arrow cones
    const coneGeo = new THREE.ConeGeometry(0.012, 0.03, 10);
    const coneMat1 = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: STRAND_COLORS.strand1, emissiveIntensity: 0.8 });
    const coneMat2 = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: STRAND_COLORS.strand2, emissiveIntensity: 0.8 });

    const cone1 = new THREE.Mesh(coneGeo, coneMat1);
    cone1.position.copy(p1Top).add(new THREE.Vector3(0, -0.04, 0));
    const cone2 = new THREE.Mesh(coneGeo, coneMat2);
    cone2.position.copy(p2Bottom).add(new THREE.Vector3(0, 0.04, 0));
    cone2.rotation.x = Math.PI;

    this.antiparallelGroup.add(badge5_1, badge3_1, badge3_2, badge5_2, cone1, cone2);
  }

  applyVisualizationStyle() {
    const isDetailed = this.visStyle === 'detailed';
    this.rungsGroup.visible = isDetailed;

    if (isDetailed) {
      this.rungsGroup.traverse((child) => {
        if (child.name === 'HBonds') child.visible = this.showHBonds;
        if (child.name === 'BaseLabel') child.visible = this.showLabels;
      });
    }

    this.antiparallelGroup.visible = this.showAntiparallel;

    // Enhance backbone materials in simplified mode
    this.backbonesGroup.traverse((mesh) => {
      if (mesh.isMesh && (mesh.name === 'Strand_1_5to3' || mesh.name === 'Strand_2_3to5')) {
        mesh.material.emissiveIntensity = isDetailed ? 0.28 : 0.65;
        mesh.material.roughness = isDetailed ? 0.25 : 0.15;
        mesh.material.metalness = isDetailed ? 0.35 : 0.6;
      }
    });
  }

  updateMetricsUI(bpCount) {
    const elBpCount = document.getElementById('metric-bp-count');
    const elTurns = document.getElementById('turns-display');
    const elPitch = document.getElementById('metric-pitch');

    if (elBpCount) elBpCount.textContent = bpCount;
    if (elTurns) elTurns.textContent = this.helicalTurns.toFixed(2) + ' turns';
    if (elPitch) {
      const pitchNm = (3.4 * (2.5 / this.helicalTurns)).toFixed(1);
      elPitch.textContent = `${pitchNm} nm/turn`;
    }
  }

  // --------------------------------------------------------------------------
  // DOM Event Bindings for the Integrated DNA Lab HUD
  // --------------------------------------------------------------------------
  setupDOMBindings() {
    // Style Toggles
    const btnDetailed = document.getElementById('btn-style-detailed');
    const btnSimplified = document.getElementById('btn-style-simplified');
    const badge = document.getElementById('style-badge');
    const modeText = document.getElementById('style-mode-text');

    if (btnDetailed && btnSimplified) {
      btnDetailed.addEventListener('click', () => {
        this.visStyle = 'detailed';
        btnDetailed.classList.add('active');
        btnSimplified.classList.remove('active');
        if (badge) badge.textContent = 'Detailed';
        if (modeText) modeText.textContent = 'Showing individual chemical bonds, hydrogen bridges, and color-coded rungs.';
        this.applyVisualizationStyle();
        audio.playClick();
      });

      btnSimplified.addEventListener('click', () => {
        this.visStyle = 'simplified';
        btnSimplified.classList.add('active');
        btnDetailed.classList.remove('active');
        if (badge) badge.textContent = 'Simplified';
        if (modeText) modeText.textContent = 'Hiding inner rungs to highlight the overall geometric spiral of the outer backbones.';
        this.applyVisualizationStyle();
        this.hideInspectorCard();
        audio.playClick();
      });
    }

    // Rotation Speed
    const sliderSpeed = document.getElementById('slider-speed');
    const speedDisplay = document.getElementById('speed-display');
    const btnPause = document.getElementById('btn-pause');
    const iconPause = document.getElementById('icon-pause');
    const iconPlay = document.getElementById('icon-play');
    const btnReverse = document.getElementById('btn-reverse');

    if (sliderSpeed) {
      sliderSpeed.addEventListener('input', (e) => {
        this.rotationSpeed = parseFloat(e.target.value);
        if (speedDisplay) speedDisplay.textContent = this.rotationSpeed.toFixed(1) + '×';
        if (this.rotationSpeed > 0 && this.isPaused) {
          this.isPaused = false;
          if (iconPause) iconPause.classList.remove('hidden');
          if (iconPlay) iconPlay.classList.add('hidden');
        }
      });
    }

    if (btnPause) {
      btnPause.addEventListener('click', () => {
        this.isPaused = !this.isPaused;
        if (iconPause) iconPause.classList.toggle('hidden', this.isPaused);
        if (iconPlay) iconPlay.classList.toggle('hidden', !this.isPaused);
        audio.playClick();
      });
    }

    if (btnReverse) {
      btnReverse.addEventListener('click', () => {
        this.rotationDirection *= -1;
        audio.playClick();
      });
    }

    // Speed Presets
    document.querySelectorAll('#dna-lab-hud .preset-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        const spd = parseFloat(pill.getAttribute('data-speed'));
        this.rotationSpeed = spd;
        this.isPaused = spd === 0;
        if (sliderSpeed) sliderSpeed.value = spd;
        if (speedDisplay) speedDisplay.textContent = spd.toFixed(1) + '×';
        if (iconPause) iconPause.classList.toggle('hidden', this.isPaused);
        if (iconPlay) iconPlay.classList.toggle('hidden', !this.isPaused);

        document.querySelectorAll('#dna-lab-hud .preset-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        audio.playClick();
      });
    });

    // Helical Turns Slider
    const sliderTurns = document.getElementById('slider-turns');
    if (sliderTurns) {
      sliderTurns.addEventListener('input', (e) => {
        this.helicalTurns = parseFloat(e.target.value);
        this.buildDNA();
      });
    }

    // Display Option Checkboxes
    const chkAntiparallel = document.getElementById('chk-antiparallel');
    if (chkAntiparallel) {
      chkAntiparallel.addEventListener('change', (e) => {
        this.showAntiparallel = e.target.checked;
        this.antiparallelGroup.visible = this.showAntiparallel;
        audio.playClick();
      });
    }

    const chkHBonds = document.getElementById('chk-hbonds');
    if (chkHBonds) {
      chkHBonds.addEventListener('change', (e) => {
        this.showHBonds = e.target.checked;
        this.applyVisualizationStyle();
        audio.playClick();
      });
    }

    const chkLabels = document.getElementById('chk-labels');
    if (chkLabels) {
      chkLabels.addEventListener('change', (e) => {
        this.showLabels = e.target.checked;
        this.applyVisualizationStyle();
        audio.playClick();
      });
    }

    const chkGrooves = document.getElementById('chk-grooves');
    if (chkGrooves) {
      chkGrooves.addEventListener('change', (e) => {
        this.showGrooves = e.target.checked;
        this.buildDNA();
        audio.playClick();
      });
    }

    // Base Filter Chips
    document.querySelectorAll('#dna-lab-hud .base-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const baseChar = chip.getAttribute('data-base');
        this.setBaseFilter(baseChar);
        audio.playClick();
      });
    });

    // Panel Collapse
    const btnCollapse = document.getElementById('btn-collapse-panel');
    const controlPanel = document.getElementById('dna-control-panel');
    if (btnCollapse && controlPanel) {
      btnCollapse.addEventListener('click', () => {
        controlPanel.classList.toggle('collapsed');
      });
    }

    // Modal Guide
    const btnInfo = document.getElementById('btn-dna-info');
    const modal = document.getElementById('dna-info-modal');
    const btnCloseModal = document.getElementById('btn-close-modal');
    if (btnInfo && modal) {
      btnInfo.addEventListener('click', () => modal.classList.remove('hidden'));
    }
    if (btnCloseModal && modal) {
      btnCloseModal.addEventListener('click', () => modal.classList.add('hidden'));
    }
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.add('hidden');
      });
    }

    // Inspector Close
    const btnCloseInsp = document.getElementById('btn-close-inspector');
    if (btnCloseInsp) {
      btnCloseInsp.addEventListener('click', () => {
        if (this.lockedRung) {
          this.unhighlightRung(this.lockedRung);
          this.lockedRung = null;
        }
        this.hideInspectorCard();
      });
    }

    // Raycast Interaction on Window/Canvas
    window.addEventListener('pointermove', (e) => this.onPointerMove(e));
    window.addEventListener('click', (e) => this.onPointerClick(e));
  }

  setBaseFilter(baseChar) {
    if (this.filteredBase === baseChar) {
      this.filteredBase = null;
      document.querySelectorAll('#dna-lab-hud .base-chip').forEach(c => c.classList.remove('filtered-active'));
      this.resetBaseHighlight();
      if (this.vrPanelCanvas) this.renderVRControlPanel();
      return;
    }

    this.filteredBase = baseChar;
    document.querySelectorAll('#dna-lab-hud .base-chip').forEach(c => {
      c.classList.toggle('filtered-active', c.getAttribute('data-base') === baseChar);
    });

    this.rungsGroup.children.forEach((rungGroup) => {
      const b1 = rungGroup.userData.base1;
      const b2 = rungGroup.userData.base2;
      const matches = (b1 === baseChar || b2 === baseChar);

      rungGroup.traverse((child) => {
        if (child.isMesh && child.material) {
          if (matches) {
            child.material.transparent = false;
            child.material.opacity = 1.0;
            if (child.material.emissive) child.material.emissiveIntensity = 0.55;
          } else {
            child.material.transparent = true;
            child.material.opacity = 0.12;
            if (child.material.emissive) child.material.emissiveIntensity = 0.05;
          }
        }
      });
    });
    if (this.vrPanelCanvas) this.renderVRControlPanel();
  }

  resetBaseHighlight() {
    this.rungsGroup.children.forEach((rungGroup) => {
      rungGroup.traverse((child) => {
        if (child.isMesh && child.material) {
          child.material.transparent = false;
          child.material.opacity = 1.0;
          if (child.material.emissive) child.material.emissiveIntensity = 0.3;
        }
      });
    });
  }

  onPointerMove(event) {
    if (!this.group.visible || this.visStyle !== 'detailed') return;
    this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    const camera = this.scene.userData?.activeCamera || this.scene.parent?.camera;
    if (!camera) return;

    this.raycaster.setFromCamera(this.mouse, camera);
    const intersects = this.raycaster.intersectObjects(this.rungMeshes, false);

    if (intersects.length > 0) {
      const hit = intersects[0].object;
      const rungGroup = hit.userData.parentRung;

      if (rungGroup && rungGroup !== this.hoveredRung && rungGroup !== this.lockedRung) {
        this.unhighlightRung(this.hoveredRung);
        this.highlightRung(rungGroup, false);
        this.hoveredRung = rungGroup;
        this.showInspectorCard(rungGroup.userData);
      }
    } else {
      if (this.hoveredRung && !this.lockedRung) {
        this.unhighlightRung(this.hoveredRung);
        this.hoveredRung = null;
        this.hideInspectorCard();
      }
    }
  }

  onPointerClick(event) {
    if (!this.group.visible || this.visStyle !== 'detailed') return;
    if (event.target.closest('#dna-lab-hud') || event.target.closest('.hud-header') || event.target.closest('.hud-dock')) {
      return;
    }

    const camera = this.scene.userData?.activeCamera || this.scene.parent?.camera;
    if (!camera) return;

    this.raycaster.setFromCamera(this.mouse, camera);
    const intersects = this.raycaster.intersectObjects(this.rungMeshes, false);

    if (intersects.length > 0) {
      audio.playClick();
      const hit = intersects[0].object;
      const rungGroup = hit.userData.parentRung;

      if (this.lockedRung === rungGroup) {
        this.unhighlightRung(this.lockedRung);
        this.lockedRung = null;
        this.hideInspectorCard();
      } else {
        if (this.lockedRung) this.unhighlightRung(this.lockedRung);
        this.highlightRung(rungGroup, true);
        this.lockedRung = rungGroup;
        this.showInspectorCard(rungGroup.userData);
      }
    } else {
      if (this.lockedRung) {
        this.unhighlightRung(this.lockedRung);
        this.lockedRung = null;
        this.hideInspectorCard();
      }
    }
  }

  highlightRung(rungGroup, isLocked) {
    if (!rungGroup) return;
    rungGroup.traverse((child) => {
      if (child.isMesh && child.material && child.material.emissive) {
        child.userData.origEmissive = child.material.emissive.getHex();
        child.userData.origEmissiveIntensity = child.material.emissiveIntensity;
        child.material.emissive.setHex(0xffffff);
        child.material.emissiveIntensity = isLocked ? 0.95 : 0.65;
      }
    });
  }

  unhighlightRung(rungGroup) {
    if (!rungGroup) return;
    rungGroup.traverse((child) => {
      if (child.isMesh && child.material && child.material.emissive && child.userData.origEmissive !== undefined) {
        child.material.emissive.setHex(child.userData.origEmissive);
        child.material.emissiveIntensity = child.userData.origEmissiveIntensity;
      }
    });
  }

  showInspectorCard(data) {
    const card = document.getElementById('inspector-card');
    if (!card) return;

    const elIdx = document.getElementById('insp-index');
    const elPair = document.getElementById('insp-pair-name');
    const elLeft = document.getElementById('insp-base-left');
    const elRight = document.getElementById('insp-base-right');
    const elHbonds = document.getElementById('insp-hbonds');
    const elAngle = document.getElementById('insp-angle');

    if (elIdx) elIdx.textContent = `Rung #${data.index} (Base Pair)`;
    if (elPair) {
      elPair.textContent = `${BASE_NAMES[data.base1].name} (${data.base1}) ${data.isAT ? '=' : '≡'} ${BASE_NAMES[data.base2].name} (${data.base2})`;
    }
    if (elLeft) {
      elLeft.textContent = `${BASE_NAMES[data.base1].name} (${data.base1}) • ${BASE_NAMES[data.base1].type}`;
      elLeft.className = `color-${data.base1.toLowerCase()}`;
    }
    if (elRight) {
      elRight.textContent = `${BASE_NAMES[data.base2].name} (${data.base2}) • ${BASE_NAMES[data.base2].type}`;
      elRight.className = `color-${data.base2.toLowerCase()}`;
    }
    if (elHbonds) {
      elHbonds.textContent = data.isAT ? '2 Hydrogen Bonds (A=T)' : '3 Hydrogen Bonds (C≡G)';
    }
    if (elAngle) elAngle.textContent = `${data.angleDeg}°`;

    card.classList.remove('hidden');
  }

  hideInspectorCard() {
    if (this.lockedRung) return;
    const card = document.getElementById('inspector-card');
    if (card) card.classList.add('hidden');
  }

  onStageEnter() {
    this.updateMetricsUI(Math.round(this.helicalTurns * 10.4));
  }

  onStageExit() {
    if (this.lockedRung) {
      this.unhighlightRung(this.lockedRung);
      this.lockedRung = null;
    }
    this.hideInspectorCard();
    const modal = document.getElementById('dna-info-modal');
    if (modal) modal.classList.add('hidden');
  }

  getInteractables() {
    return [...(this.vrInteractables || []), ...(this.rungInteractables || [])];
  }

  // --------------------------------------------------------------------------
  // 3D VR Spatial Controls Panel (Immersive VR HUD)
  // --------------------------------------------------------------------------
  buildVRControlPanel() {
    this.vrPanelGroup = new THREE.Group();
    // Position comfortably to the right of the DNA helix, angled towards the user
    this.vrPanelGroup.position.set(0.42, 0.02, 0.08);
    this.vrPanelGroup.rotation.y = -0.38;

    this.vrPanelW = 0.38;
    this.vrPanelH = 0.58;
    this.canvasW = 1024;
    this.canvasH = 1536;

    // Dark cyber glass backplate
    const frameGeo = new THREE.BoxGeometry(this.vrPanelW + 0.012, this.vrPanelH + 0.012, 0.008);
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x070e1c,
      roughness: 0.2,
      metalness: 0.8,
      transparent: true,
      opacity: 0.94
    });
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    this.vrPanelGroup.add(frameMesh);

    // Glowing border trim
    const borderGeo = new THREE.BoxGeometry(this.vrPanelW + 0.016, this.vrPanelH + 0.016, 0.004);
    const borderMat = new THREE.MeshBasicMaterial({
      color: 0x00f2fe,
      transparent: true,
      opacity: 0.45
    });
    const borderMesh = new THREE.Mesh(borderGeo, borderMat);
    borderMesh.position.z = -0.002;
    this.vrPanelGroup.add(borderMesh);

    // Front Display Canvas
    this.vrPanelCanvas = document.createElement('canvas');
    this.vrPanelCanvas.width = this.canvasW;
    this.vrPanelCanvas.height = this.canvasH;
    this.vrPanelCtx = this.vrPanelCanvas.getContext('2d');
    this.vrPanelTexture = new THREE.CanvasTexture(this.vrPanelCanvas);

    const faceGeo = new THREE.PlaneGeometry(this.vrPanelW, this.vrPanelH);
    const faceMat = new THREE.MeshBasicMaterial({
      map: this.vrPanelTexture,
      transparent: true,
      depthWrite: true,
      side: THREE.FrontSide
    });
    this.vrPanelFace = new THREE.Mesh(faceGeo, faceMat);
    this.vrPanelFace.position.z = 0.005;
    this.vrPanelGroup.add(this.vrPanelFace);

    // Interactive button definitions on canvas
    this.vrButtons = [
      // Section 1: Visualization Style
      {
        id: 'vis_detailed',
        name: 'Style: Detailed Base-Pair',
        x: 44, y: 225, w: 450, h: 80,
        action: () => {
          this.visStyle = 'detailed';
          this.applyVisualizationStyle();
        }
      },
      {
        id: 'vis_simplified',
        name: 'Style: Simplified Strand',
        x: 530, y: 225, w: 450, h: 80,
        action: () => {
          this.visStyle = 'simplified';
          this.applyVisualizationStyle();
          this.hideInspectorCard();
        }
      },

      // Section 2: Rotation Speed
      {
        id: 'speed_pause',
        name: 'Speed: Play/Pause',
        x: 44, y: 420, w: 210, h: 75,
        action: () => {
          this.isPaused = !this.isPaused;
        }
      },
      {
        id: 'speed_03',
        name: 'Speed: 0.3x Slow',
        x: 280, y: 420, w: 210, h: 75,
        action: () => {
          this.rotationSpeed = 0.3;
          this.isPaused = false;
        }
      },
      {
        id: 'speed_10',
        name: 'Speed: 1.0x Normal',
        x: 520, y: 420, w: 210, h: 75,
        action: () => {
          this.rotationSpeed = 1.0;
          this.isPaused = false;
        }
      },
      {
        id: 'speed_22',
        name: 'Speed: 2.2x Fast',
        x: 760, y: 420, w: 220, h: 75,
        action: () => {
          this.rotationSpeed = 2.2;
          this.isPaused = false;
        }
      },
      {
        id: 'speed_reverse',
        name: 'Speed: Reverse Spin',
        x: 44, y: 510, w: 936, h: 60,
        action: () => {
          this.rotationDirection *= -1;
        }
      },

      // Section 3: Helical Turns
      {
        id: 'turns_10',
        name: 'Turns: 1.0 Stretched',
        x: 44, y: 680, w: 295, h: 70,
        action: () => {
          this.helicalTurns = 1.0;
          this.buildDNA();
        }
      },
      {
        id: 'turns_25',
        name: 'Turns: 2.5 Standard',
        x: 364, y: 680, w: 295, h: 70,
        action: () => {
          this.helicalTurns = 2.5;
          this.buildDNA();
        }
      },
      {
        id: 'turns_50',
        name: 'Turns: 5.0 Compressed',
        x: 684, y: 680, w: 296, h: 70,
        action: () => {
          this.helicalTurns = 5.0;
          this.buildDNA();
        }
      },
      {
        id: 'turns_minus',
        name: 'Turns: -0.5 Turns',
        x: 44, y: 760, w: 450, h: 55,
        action: () => {
          this.helicalTurns = Math.max(1.0, parseFloat((this.helicalTurns - 0.5).toFixed(1)));
          this.buildDNA();
        }
      },
      {
        id: 'turns_plus',
        name: 'Turns: +0.5 Turns',
        x: 530, y: 760, w: 450, h: 55,
        action: () => {
          this.helicalTurns = Math.min(5.5, parseFloat((this.helicalTurns + 0.5).toFixed(1)));
          this.buildDNA();
        }
      },

      // Section 4: Base-Pair Filter (A, T, G, C)
      {
        id: 'base_A',
        name: 'Base Filter: Adenine (A)',
        x: 44, y: 890, w: 210, h: 75,
        action: () => {
          this.setBaseFilter(this.filteredBase === 'A' ? null : 'A');
        }
      },
      {
        id: 'base_T',
        name: 'Base Filter: Thymine (T)',
        x: 280, y: 890, w: 210, h: 75,
        action: () => {
          this.setBaseFilter(this.filteredBase === 'T' ? null : 'T');
        }
      },
      {
        id: 'base_G',
        name: 'Base Filter: Guanine (G)',
        x: 520, y: 890, w: 210, h: 75,
        action: () => {
          this.setBaseFilter(this.filteredBase === 'G' ? null : 'G');
        }
      },
      {
        id: 'base_C',
        name: 'Base Filter: Cytosine (C)',
        x: 760, y: 890, w: 220, h: 75,
        action: () => {
          this.setBaseFilter(this.filteredBase === 'C' ? null : 'C');
        }
      },
      {
        id: 'base_all',
        name: 'Base Filter: Show All Bases',
        x: 44, y: 980, w: 936, h: 55,
        action: () => {
          this.setBaseFilter(null);
        }
      },

      // Section 5: Camera Perspectives
      {
        id: 'cam_iso',
        name: 'Camera: Isometric 3D',
        x: 44, y: 1145, w: 295, h: 70,
        action: () => {
          if (window.__setDnaCamPreset) window.__setDnaCamPreset('isometric');
        }
      },
      {
        id: 'cam_side',
        name: 'Camera: Side Profile',
        x: 364, y: 1145, w: 295, h: 70,
        action: () => {
          if (window.__setDnaCamPreset) window.__setDnaCamPreset('side');
        }
      },
      {
        id: 'cam_axial',
        name: 'Camera: Axial Top-Down',
        x: 684, y: 1145, w: 296, h: 70,
        action: () => {
          if (window.__setDnaCamPreset) window.__setDnaCamPreset('axial');
        }
      }
    ];

    // Create 3D invisible hitboxes for hand-tracking & raycasting
    this.vrInteractables = [];
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    hitMat.colorWrite = false;
    hitMat.depthWrite = false;

    this.vrButtons.forEach(btn => {
      const nx = (btn.x + btn.w / 2) / this.canvasW - 0.5;
      const ny = 0.5 - (btn.y + btn.h / 2) / this.canvasH;
      const x3d = nx * this.vrPanelW;
      const y3d = ny * this.vrPanelH;
      const w3d = (btn.w / this.canvasW) * this.vrPanelW;
      const h3d = (btn.h / this.canvasH) * this.vrPanelH;

      const hitGeo = new THREE.PlaneGeometry(w3d, h3d);
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.set(x3d, y3d, 0.008);

      hitMesh.userData = {
        name: btn.name,
        isInteractive: true,
        onHoverStart: () => {},
        onHoverEnd: () => {},
        onPinchGrab: () => {
          btn.action();
          audio.playClick();
          this.renderVRControlPanel();
          this.syncDOMControls();
        }
      };

      this.vrPanelGroup.add(hitMesh);
      this.vrInteractables.push(hitMesh);
    });

    this.group.add(this.vrPanelGroup);
    this.renderVRControlPanel();
  }

  drawPill(ctx, x, y, w, h, r, fill, stroke, strokeWidth = 2) {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x, y, w, h, r);
      } else {
        ctx.rect(x, y, w, h);
      }
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = strokeWidth;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x, y, w, h, r);
      } else {
        ctx.rect(x, y, w, h);
      }
      ctx.stroke();
    }
  }

  renderVRControlPanel() {
    if (!this.vrPanelCtx) return;
    const ctx = this.vrPanelCtx;
    ctx.clearRect(0, 0, this.canvasW, this.canvasH);

    // 1. Tablet Body & Neon Border
    this.drawPill(ctx, 12, 12, 1000, 1512, 28, 'rgba(8, 14, 26, 0.95)', '#00f2fe', 3);

    // 2. Header Bar
    this.drawPill(ctx, 24, 24, 976, 110, 20, 'rgba(15, 23, 42, 0.90)', '#0284c7', 1.5);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🧬 DNA Lab Controls', 512, 65);

    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#00f2fe';
    ctx.fillText('✦ IMMERSIVE VR SPATIAL WORKSTATION ✦', 512, 106);

    // ------------------------------------------------------------------------
    // SECTION 1: VISUALIZATION STYLE
    // ------------------------------------------------------------------------
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left';
    ctx.fillText('VISUALIZATION STYLE', 44, 185);

    // Status pill
    const isDetailed = this.visStyle === 'detailed';
    this.drawPill(ctx, 800, 165, 180, 40, 12, isDetailed ? 'rgba(0, 242, 254, 0.2)' : 'rgba(168, 85, 247, 0.2)', isDetailed ? '#00f2fe' : '#a855f7', 2);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = isDetailed ? '#00f2fe' : '#a855f7';
    ctx.textAlign = 'center';
    ctx.fillText(isDetailed ? 'Detailed' : 'Simplified', 890, 185);

    // Style button: Detailed
    this.drawPill(ctx, 44, 225, 450, 80, 16, isDetailed ? 'rgba(0, 242, 254, 0.22)' : 'rgba(30, 41, 59, 0.7)', isDetailed ? '#00f2fe' : '#334155', isDetailed ? 3 : 1.5);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = isDetailed ? '#ffffff' : '#cbd5e1';
    ctx.fillText('≡ Detailed Base-Pair', 269, 265);

    // Style button: Simplified
    this.drawPill(ctx, 530, 225, 450, 80, 16, !isDetailed ? 'rgba(0, 242, 254, 0.22)' : 'rgba(30, 41, 59, 0.7)', !isDetailed ? '#00f2fe' : '#334155', !isDetailed ? 3 : 1.5);
    ctx.fillStyle = !isDetailed ? '#ffffff' : '#cbd5e1';
    ctx.fillText('∿ Simplified Strand', 755, 265);

    // Subtext description
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'left';
    ctx.fillText(isDetailed ? '● Showing chemical bonds, hydrogen bridges, and color-coded rungs.' : '● Hiding inner rungs to highlight the continuous helical backbone ribbon.', 44, 335);

    // ------------------------------------------------------------------------
    // SECTION 2: ROTATION SPEED
    // ------------------------------------------------------------------------
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('ROTATION SPEED', 44, 385);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#00f2fe';
    ctx.fillText(this.isPaused ? 'PAUSED' : `${this.rotationSpeed.toFixed(1)}×`, 980, 385);

    // Speed button: Pause/Play
    this.drawPill(ctx, 44, 420, 210, 75, 14, this.isPaused ? 'rgba(239, 68, 68, 0.25)' : 'rgba(30, 41, 59, 0.7)', this.isPaused ? '#ef4444' : '#334155', this.isPaused ? 3 : 1.5);
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = this.isPaused ? '#fca5a5' : '#e2e8f0';
    ctx.fillText(this.isPaused ? '▶ Play' : '⏸ Pause', 149, 458);

    // Speed button: 0.3x
    const isSlow = !this.isPaused && Math.abs(this.rotationSpeed - 0.3) < 0.05;
    this.drawPill(ctx, 280, 420, 210, 75, 14, isSlow ? 'rgba(0, 242, 254, 0.22)' : 'rgba(30, 41, 59, 0.7)', isSlow ? '#00f2fe' : '#334155', isSlow ? 3 : 1.5);
    ctx.fillStyle = isSlow ? '#ffffff' : '#cbd5e1';
    ctx.fillText('0.3× Slow', 385, 458);

    // Speed button: 1.0x Normal
    const isNormal = !this.isPaused && Math.abs(this.rotationSpeed - 1.0) < 0.05;
    this.drawPill(ctx, 520, 420, 210, 75, 14, isNormal ? 'rgba(0, 242, 254, 0.22)' : 'rgba(30, 41, 59, 0.7)', isNormal ? '#00f2fe' : '#334155', isNormal ? 3 : 1.5);
    ctx.fillStyle = isNormal ? '#ffffff' : '#cbd5e1';
    ctx.fillText('1.0× Normal', 625, 458);

    // Speed button: 2.2x Fast
    const isFast = !this.isPaused && Math.abs(this.rotationSpeed - 2.2) < 0.05;
    this.drawPill(ctx, 760, 420, 220, 75, 14, isFast ? 'rgba(0, 242, 254, 0.22)' : 'rgba(30, 41, 59, 0.7)', isFast ? '#00f2fe' : '#334155', isFast ? 3 : 1.5);
    ctx.fillStyle = isFast ? '#ffffff' : '#cbd5e1';
    ctx.fillText('2.2× Fast', 870, 458);

    // Reverse button
    this.drawPill(ctx, 44, 510, 936, 60, 14, 'rgba(30, 41, 59, 0.7)', '#475569', 1.5);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`🔄 Reverse Spin Direction (${this.rotationDirection > 0 ? 'Clockwise' : 'Counter-Clockwise'})`, 512, 540);

    // ------------------------------------------------------------------------
    // SECTION 3: HELICAL TURNS
    // ------------------------------------------------------------------------
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left';
    ctx.fillText('HELICAL TURNS', 44, 615);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#00f2fe';
    ctx.fillText(`${this.helicalTurns.toFixed(2)} turns`, 980, 615);

    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'left';
    ctx.fillText('Adjusts 360° twists. Compresses or stretches the double helix.', 44, 648);

    // Turn preset 1.0
    const isT1 = Math.abs(this.helicalTurns - 1.0) < 0.1;
    this.drawPill(ctx, 44, 680, 295, 70, 14, isT1 ? 'rgba(0, 242, 254, 0.22)' : 'rgba(30, 41, 59, 0.7)', isT1 ? '#00f2fe' : '#334155', isT1 ? 3 : 1.5);
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = isT1 ? '#ffffff' : '#cbd5e1';
    ctx.fillText('1.0 (Stretched)', 191, 715);

    // Turn preset 2.5
    const isT25 = Math.abs(this.helicalTurns - 2.5) < 0.1;
    this.drawPill(ctx, 364, 680, 295, 70, 14, isT25 ? 'rgba(0, 242, 254, 0.22)' : 'rgba(30, 41, 59, 0.7)', isT25 ? '#00f2fe' : '#334155', isT25 ? 3 : 1.5);
    ctx.fillStyle = isT25 ? '#ffffff' : '#cbd5e1';
    ctx.fillText('2.5 (Standard)', 511, 715);

    // Turn preset 5.0
    const isT5 = Math.abs(this.helicalTurns - 5.0) < 0.1;
    this.drawPill(ctx, 684, 680, 296, 70, 14, isT5 ? 'rgba(0, 242, 254, 0.22)' : 'rgba(30, 41, 59, 0.7)', isT5 ? '#00f2fe' : '#334155', isT5 ? 3 : 1.5);
    ctx.fillStyle = isT5 ? '#ffffff' : '#cbd5e1';
    ctx.fillText('5.0 (Compressed)', 832, 715);

    // Turn fine tuning buttons
    this.drawPill(ctx, 44, 760, 450, 55, 12, 'rgba(30, 41, 59, 0.7)', '#475569', 1.5);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('➖ Less Twists (-0.5)', 269, 788);

    this.drawPill(ctx, 530, 760, 450, 55, 12, 'rgba(30, 41, 59, 0.7)', '#475569', 1.5);
    ctx.fillText('➕ More Twists (+0.5)', 755, 788);

    // ------------------------------------------------------------------------
    // SECTION 4: NITROGENOUS BASE-PAIR FILTER
    // ------------------------------------------------------------------------
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left';
    ctx.fillText('BASE-PAIR FILTER (A, T, G, C)', 44, 855);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#00f2fe';
    ctx.fillText(this.filteredBase ? `Filter: ${this.filteredBase}` : 'All Bases', 980, 855);

    // 4 Base chips
    const isA = this.filteredBase === 'A';
    this.drawPill(ctx, 44, 890, 210, 75, 14, isA ? 'rgba(239, 68, 68, 0.35)' : 'rgba(30, 41, 59, 0.7)', isA ? '#ef4444' : 'rgba(239, 68, 68, 0.5)', isA ? 3 : 1.5);
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#fca5a5';
    ctx.fillText('Adenine (A)', 149, 928);

    const isT = this.filteredBase === 'T';
    this.drawPill(ctx, 280, 890, 210, 75, 14, isT ? 'rgba(56, 189, 248, 0.35)' : 'rgba(30, 41, 59, 0.7)', isT ? '#38bdf8' : 'rgba(56, 189, 248, 0.5)', isT ? 3 : 1.5);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('Thymine (T)', 385, 928);

    const isG = this.filteredBase === 'G';
    this.drawPill(ctx, 520, 890, 210, 75, 14, isG ? 'rgba(16, 185, 129, 0.35)' : 'rgba(30, 41, 59, 0.7)', isG ? '#10b981' : 'rgba(16, 185, 129, 0.5)', isG ? 3 : 1.5);
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText('Guanine (G)', 625, 928);

    const isC = this.filteredBase === 'C';
    this.drawPill(ctx, 760, 890, 220, 75, 14, isC ? 'rgba(245, 158, 11, 0.35)' : 'rgba(30, 41, 59, 0.7)', isC ? '#f59e0b' : 'rgba(245, 158, 11, 0.5)', isC ? 3 : 1.5);
    ctx.fillStyle = '#fcd34d';
    ctx.fillText('Cytosine (C)', 870, 928);

    // Clear filter button
    this.drawPill(ctx, 44, 980, 936, 55, 12, 'rgba(30, 41, 59, 0.7)', '#475569', 1.5);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Show All Bases (Clear Filter)', 512, 1008);

    // ------------------------------------------------------------------------
    // SECTION 5: CAMERA PERSPECTIVES
    // ------------------------------------------------------------------------
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left';
    ctx.fillText('CAMERA PERSPECTIVES', 44, 1075);

    this.drawPill(ctx, 44, 1110, 295, 70, 14, 'rgba(30, 41, 59, 0.7)', '#475569', 1.5);
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Isometric (3D)', 191, 1145);

    this.drawPill(ctx, 364, 1110, 295, 70, 14, 'rgba(30, 41, 59, 0.7)', '#475569', 1.5);
    ctx.fillText('Side Profile', 511, 1145);

    this.drawPill(ctx, 684, 1110, 296, 70, 14, 'rgba(30, 41, 59, 0.7)', '#475569', 1.5);
    ctx.fillText('Axial (Top)', 832, 1145);

    // Footer Tips
    this.drawPill(ctx, 44, 1220, 936, 100, 16, 'rgba(15, 23, 42, 0.7)', '#0284c7', 1.5);
    ctx.font = '21px system-ui, sans-serif';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('✨ In VR: Point your hand/controller and pinch any control above!', 512, 1255);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('💡 You can also pinch individual base pairs on the DNA to inspect them!', 512, 1290);

    this.vrPanelTexture.needsUpdate = true;
  }

  syncDOMControls() {
    // 1. Style
    const btnDetailed = document.getElementById('btn-style-detailed');
    const btnSimplified = document.getElementById('btn-style-simplified');
    const badge = document.getElementById('style-badge');
    if (btnDetailed && btnSimplified) {
      btnDetailed.classList.toggle('active', this.visStyle === 'detailed');
      btnSimplified.classList.toggle('active', this.visStyle === 'simplified');
      if (badge) badge.textContent = this.visStyle === 'detailed' ? 'Detailed' : 'Simplified';
    }

    // 2. Speed
    const speedDisplay = document.getElementById('speed-display');
    const iconPause = document.getElementById('icon-pause');
    const iconPlay = document.getElementById('icon-play');
    const sliderSpeed = document.getElementById('slider-speed');
    if (speedDisplay) speedDisplay.textContent = this.isPaused ? '0.0×' : `${this.rotationSpeed.toFixed(1)}×`;
    if (sliderSpeed) sliderSpeed.value = this.isPaused ? 0 : this.rotationSpeed;
    if (iconPause) iconPause.classList.toggle('hidden', this.isPaused);
    if (iconPlay) iconPlay.classList.toggle('hidden', !this.isPaused);
    document.querySelectorAll('#dna-lab-hud .preset-pill').forEach((pill) => {
      const spd = parseFloat(pill.getAttribute('data-speed'));
      pill.classList.toggle('active', !this.isPaused && Math.abs(spd - this.rotationSpeed) < 0.05);
    });

    // 3. Turns
    const sliderTurns = document.getElementById('slider-turns');
    const turnsDisplay = document.getElementById('turns-display');
    if (sliderTurns) sliderTurns.value = this.helicalTurns;
    if (turnsDisplay) turnsDisplay.textContent = `${this.helicalTurns.toFixed(2)} turns`;

    // 4. Base filter
    document.querySelectorAll('#dna-lab-hud .base-chip').forEach((chip) => {
      chip.classList.toggle('filtered-active', chip.getAttribute('data-base') === this.filteredBase);
    });
  }

  update(delta) {
    if (!this.group.visible) return;
    this.time += delta;

    if (!this.isPaused && this.dnaRoot) {
      this.dnaRoot.rotation.y += delta * this.rotationSpeed * this.rotationDirection * 0.55;
    }
  }
}
