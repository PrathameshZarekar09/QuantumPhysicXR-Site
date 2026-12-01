/**
 * ============================================================================
 * 3D Interactive DNA Double Helix Model
 * Molecular Visualization Engine with Three.js
 * ============================================================================
 */

(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // Configuration & Constants
  // --------------------------------------------------------------------------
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

  const STRAND_COLORS = {
    strand1: 0x7c4dff, // 5' to 3' - Vivid Purple/Indigo
    strand2: 0x00b4d8, // 3' to 5' - Vivid Cyan/Blue
  };

  // Fixed sequence of complementary base pairs for biological authenticity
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

  // --------------------------------------------------------------------------
  // Application State
  // --------------------------------------------------------------------------
  const state = {
    // 1. Rotation Speed: adjusts how fast the DNA strand spins around its central vertical axis
    rotationSpeed: 1.0,           // 0.0 to 3.0
    isPaused: false,
    rotationDirection: 1,         // 1: CW, -1: CCW

    // 2. Helical Turns: number of complete 360-degree twists visible in frame
    helicalTurns: 2.5,            // 1.0 to 5.0

    // 3. Visualization Style: 'detailed' vs 'simplified'
    visStyle: 'detailed',

    // Display & Molecular Toggles
    showAntiparallel: true,
    showHBonds: true,
    showLabels: true,
    showGrooves: true,            // Major (~216°) and Minor (~144°) grooves

    // Selection & Filter State
    hoveredRung: null,
    lockedRung: null,
    filteredBase: null,

    // Dimensions
    helixHeight: 28.0,
    helixRadius: 3.8,
  };

  // --------------------------------------------------------------------------
  // Three.js Core Objects
  // --------------------------------------------------------------------------
  let scene, camera, renderer, controls;
  let dnaRootGroup;
  let backbonesGroup, rungsGroup, antiparallelGroup;
  let raycaster, mouse;
  let rungMeshes = [];
  let flowParticles1, flowParticles2;

  // --------------------------------------------------------------------------
  // Audio Synthesis for Tactile Feedback (Subtle Click)
  // --------------------------------------------------------------------------
  let audioCtx = null;
  function playClickSound(freq = 600, duration = 0.04) {
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(180, audioCtx.currentTime + duration);
      gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  // --------------------------------------------------------------------------
  // Canvas Helper: Cross-browser Rounded Rectangle
  // --------------------------------------------------------------------------
  function drawRoundedRect(ctx, x, y, width, height, radius) {
    if (ctx.roundRect) {
      ctx.roundRect(x, y, width, height, radius);
    } else {
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + width - radius, y);
      ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
      ctx.lineTo(x + width, y + height - radius);
      ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
      ctx.lineTo(x + radius, y + height);
      ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
    }
  }

  // --------------------------------------------------------------------------
  // Initialization
  // --------------------------------------------------------------------------
  function init() {
    const container = document.getElementById('canvas-container');

    // 1. Scene
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0a0e17, 0.014);

    // 2. Camera
    const aspect = window.innerWidth / window.innerHeight;
    camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 1000);
    camera.position.set(0, 3, 38);

    // 3. Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.appendChild(renderer.domElement);

    // 4. OrbitControls
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.rotateSpeed = 0.8;
    controls.zoomSpeed = 1.0;
    controls.panSpeed = 0.8;
    controls.minDistance = 8;
    controls.maxDistance = 85;
    controls.target.set(0, 0, 0);

    // 5. Lighting
    setupLighting();

    // 6. Ambient Atmosphere
    setupBackgroundAtmosphere();

    // 7. Raycasting
    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2(-9999, -9999);

    // 8. Root DNA Group
    dnaRootGroup = new THREE.Group();
    scene.add(dnaRootGroup);

    // 9. Build Geometry
    rebuildDNA();

    // 10. Bind Events
    bindUIEvents();
    window.addEventListener('resize', onWindowResize, false);
    window.addEventListener('pointermove', onPointerMove, false);
    window.addEventListener('click', onCanvasClick, false);
    window.addEventListener('keydown', onKeyDown, false);

    // 11. Start Loop
    animate();
  }

  // --------------------------------------------------------------------------
  // Lighting Setup
  // --------------------------------------------------------------------------
  function setupLighting() {
    const ambientLight = new THREE.AmbientLight(0xdff9fb, 0.65);
    scene.add(ambientLight);

    // Key Light
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.2);
    keyLight.position.set(22, 28, 22);
    scene.add(keyLight);

    // Fill Light
    const fillLight = new THREE.DirectionalLight(0x00d2d3, 0.85);
    fillLight.position.set(-22, -16, 16);
    scene.add(fillLight);

    // Rim Light
    const rimLight = new THREE.DirectionalLight(0x7c4dff, 1.1);
    rimLight.position.set(0, 22, -26);
    scene.add(rimLight);

    // Core Axis Point Light
    const coreLight = new THREE.PointLight(0xffffff, 0.7, 32);
    coreLight.position.set(0, 0, 0);
    scene.add(coreLight);
  }

  // --------------------------------------------------------------------------
  // Ambient Floating Molecular Particles
  // --------------------------------------------------------------------------
  function setupBackgroundAtmosphere() {
    const particleCount = 220;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);

    const palette = [
      new THREE.Color(0x00d2d3),
      new THREE.Color(0x7c4dff),
      new THREE.Color(0xff4757),
      new THREE.Color(0x2ed573),
    ];

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * 120;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 85;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 85;

      const c = palette[Math.floor(Math.random() * palette.length)];
      colors[i * 3 + 0] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 0.9,
      vertexColors: true,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
    });

    const particles = new THREE.Points(geometry, material);
    scene.add(particles);
  }

  // --------------------------------------------------------------------------
  // Build DNA Model
  // --------------------------------------------------------------------------
  function rebuildDNA() {
    // Clear existing objects
    while (dnaRootGroup.children.length > 0) {
      const obj = dnaRootGroup.children[0];
      dnaRootGroup.remove(obj);
      disposeHierarchy(obj);
    }
    rungMeshes = [];

    // Sub-groups
    backbonesGroup = new THREE.Group();
    rungsGroup = new THREE.Group();
    antiparallelGroup = new THREE.Group();

    dnaRootGroup.add(backbonesGroup);
    dnaRootGroup.add(rungsGroup);
    dnaRootGroup.add(antiparallelGroup);

    const totalAngle = state.helicalTurns * Math.PI * 2;
    // Major (~216°) and Minor (~144°) grooves separation in B-DNA
    const strandAngleOffset = state.showGrooves ? (144 * Math.PI / 180) : Math.PI;
    const H = state.helixHeight;
    const R = state.helixRadius;

    // Number of base pairs: proportional to helical turns (~10.5 base pairs per complete turn)
    const basePairCount = Math.max(10, Math.round(state.helicalTurns * 10.5));

    updateMetricsUI(basePairCount);

    // 1. Build Sugar-Phosphate Backbones
    buildBackbones(H, R, totalAngle, strandAngleOffset);

    // 2. Build Base-Pair Rungs
    buildBasePairs(H, R, totalAngle, strandAngleOffset, basePairCount);

    // 3. Build Antiparallel Indicators
    buildAntiparallelIndicators(H, R, totalAngle, strandAngleOffset);

    // 4. Apply Style
    applyVisualizationStyle();
  }

  // --------------------------------------------------------------------------
  // 1. Sugar-Phosphate Backbones (Continuous Twisting Ribbons)
  // --------------------------------------------------------------------------
  function buildBackbones(H, R, totalAngle, strandAngleOffset) {
    const samples = 260;
    const pointsStrand1 = [];
    const pointsStrand2 = [];

    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const y = -H / 2 + t * H;
      const theta = (t - 0.5) * totalAngle;

      // Strand 1
      const x1 = R * Math.cos(theta);
      const z1 = R * Math.sin(theta);
      pointsStrand1.push(new THREE.Vector3(x1, y, z1));

      // Strand 2 (Offset by strandAngleOffset)
      const x2 = R * Math.cos(theta + strandAngleOffset);
      const z2 = R * Math.sin(theta + strandAngleOffset);
      pointsStrand2.push(new THREE.Vector3(x2, y, z2));
    }

    const curve1 = new THREE.CatmullRomCurve3(pointsStrand1);
    const curve2 = new THREE.CatmullRomCurve3(pointsStrand2);

    // Tubular strands
    const tubeGeo1 = new THREE.TubeGeometry(curve1, 180, 0.44, 16, false);
    const tubeGeo2 = new THREE.TubeGeometry(curve2, 180, 0.44, 16, false);

    const matStrand1 = new THREE.MeshPhysicalMaterial({
      color: STRAND_COLORS.strand1,
      roughness: 0.22,
      metalness: 0.35,
      clearcoat: 0.8,
      clearcoatRoughness: 0.15,
      emissive: STRAND_COLORS.strand1,
      emissiveIntensity: 0.3,
    });

    const matStrand2 = new THREE.MeshPhysicalMaterial({
      color: STRAND_COLORS.strand2,
      roughness: 0.22,
      metalness: 0.35,
      clearcoat: 0.8,
      clearcoatRoughness: 0.15,
      emissive: STRAND_COLORS.strand2,
      emissiveIntensity: 0.3,
    });

    const meshStrand1 = new THREE.Mesh(tubeGeo1, matStrand1);
    const meshStrand2 = new THREE.Mesh(tubeGeo2, matStrand2);

    meshStrand1.name = "Strand_1_5to3";
    meshStrand2.name = "Strand_2_3to5";

    backbonesGroup.add(meshStrand1);
    backbonesGroup.add(meshStrand2);

    // Secondary Twisting Ribbon Strip (Extruded flat ribbon for textbook aesthetic)
    buildTwistingRibbonStrip(pointsStrand1, STRAND_COLORS.strand1, 0.75, backbonesGroup);
    buildTwistingRibbonStrip(pointsStrand2, STRAND_COLORS.strand2, 0.75, backbonesGroup);

    // Phosphate Group Beads (Spherical nodes representing alternating phosphate-deoxyribose units)
    const beadGeo = new THREE.SphereGeometry(0.35, 14, 14);
    const beadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.65,
      emissive: 0x8899aa,
      emissiveIntensity: 0.25
    });

    const beadStep = Math.max(2, Math.floor(samples / (state.helicalTurns * 20)));
    for (let i = 0; i <= samples; i += beadStep) {
      const b1 = new THREE.Mesh(beadGeo, beadMat);
      b1.position.copy(pointsStrand1[i]);
      backbonesGroup.add(b1);

      const b2 = new THREE.Mesh(beadGeo, beadMat);
      b2.position.copy(pointsStrand2[i]);
      backbonesGroup.add(b2);
    }
  }

  // Custom Twisting Ribbon Mesh
  function buildTwistingRibbonStrip(points, colorHex, ribbonWidth, parentGroup) {
    const numPts = points.length;
    const vertices = [];
    const indices = [];

    for (let i = 0; i < numPts; i++) {
      const p = points[i];
      // Normal radial outward vector from central Y axis
      const normal = new THREE.Vector3(p.x, 0, p.z).normalize();
      const halfW = ribbonWidth * 0.5;

      const pLeft = new THREE.Vector3().copy(p).addScaledVector(normal, -halfW);
      const pRight = new THREE.Vector3().copy(p).addScaledVector(normal, halfW);

      vertices.push(pLeft.x, pLeft.y, pLeft.z);
      vertices.push(pRight.x, pRight.y, pRight.z);

      if (i < numPts - 1) {
        const v0 = i * 2;
        const v1 = i * 2 + 1;
        const v2 = (i + 1) * 2;
        const v3 = (i + 1) * 2 + 1;

        // Two triangles forming quad (double-sided)
        indices.push(v0, v1, v2);
        indices.push(v1, v3, v2);
        indices.push(v2, v1, v0);
        indices.push(v2, v3, v1);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshPhysicalMaterial({
      color: colorHex,
      roughness: 0.2,
      metalness: 0.4,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
      emissive: colorHex,
      emissiveIntensity: 0.35
    });

    const ribbonMesh = new THREE.Mesh(geo, mat);
    parentGroup.add(ribbonMesh);
  }

  // --------------------------------------------------------------------------
  // 2. Base-Pair Rungs (Horizontal Bars, Color-Coded A, T, C, G)
  // --------------------------------------------------------------------------
  function buildBasePairs(H, R, totalAngle, strandAngleOffset, count) {
    const rungCylinderGeo = new THREE.CylinderGeometry(0.24, 0.24, 1.0, 14);

    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const y = -H / 2 + t * H;
      const theta = (t - 0.5) * totalAngle;

      const P1 = new THREE.Vector3(R * Math.cos(theta), y, R * Math.sin(theta));
      const P2 = new THREE.Vector3(R * Math.cos(theta + strandAngleOffset), y, R * Math.sin(theta + strandAngleOffset));

      const seqIndex = i % DNA_SEQUENCE.length;
      const [base1, base2] = DNA_SEQUENCE[seqIndex];
      const isAT = (base1 === 'A' && base2 === 'T') || (base1 === 'T' && base2 === 'A');
      const hBondCount = isAT ? 2 : 3;

      const rungGroup = new THREE.Group();
      rungGroup.userData = {
        index: i + 1,
        base1: base1,
        base2: base2,
        isAT: isAT,
        hBondCount: hBondCount,
        angleDeg: (((theta * 180 / Math.PI) % 360 + 360) % 360).toFixed(1),
        pos1: P1,
        pos2: P2,
      };

      const dir = new THREE.Vector3().subVectors(P2, P1);
      const totalLen = dir.length();
      const unitDir = dir.clone().normalize();
      const midpoint = new THREE.Vector3().addVectors(P1, P2).multiplyScalar(0.5);

      const gapWidth = 0.65;
      const baseLen = (totalLen - gapWidth) / 2;

      // Base 1 Cylinder
      const base1Center = new THREE.Vector3().copy(P1).addScaledVector(unitDir, baseLen * 0.5);
      const matBase1 = new THREE.MeshStandardMaterial({
        color: BASE_COLORS[base1],
        roughness: 0.35,
        metalness: 0.25,
        emissive: BASE_COLORS[base1],
        emissiveIntensity: 0.3,
      });
      const meshBase1 = new THREE.Mesh(rungCylinderGeo, matBase1);
      orientCylinder(meshBase1, P1, new THREE.Vector3().copy(P1).addScaledVector(unitDir, baseLen));
      meshBase1.userData = { parentRung: rungGroup, base: base1 };
      rungGroup.add(meshBase1);

      // Base 2 Cylinder
      const base2Center = new THREE.Vector3().copy(P2).addScaledVector(unitDir, -baseLen * 0.5);
      const matBase2 = new THREE.MeshStandardMaterial({
        color: BASE_COLORS[base2],
        roughness: 0.35,
        metalness: 0.25,
        emissive: BASE_COLORS[base2],
        emissiveIntensity: 0.3,
      });
      const meshBase2 = new THREE.Mesh(rungCylinderGeo, matBase2);
      orientCylinder(meshBase2, new THREE.Vector3().copy(P2).addScaledVector(unitDir, -baseLen), P2);
      meshBase2.userData = { parentRung: rungGroup, base: base2 };
      rungGroup.add(meshBase2);

      // Invisible Raycast Hit Box
      const hitBoxGeo = new THREE.CylinderGeometry(0.55, 0.55, totalLen, 8);
      const hitBoxMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitBox = new THREE.Mesh(hitBoxGeo, hitBoxMat);
      orientCylinder(hitBox, P1, P2);
      hitBox.userData = { parentRung: rungGroup };
      rungGroup.add(hitBox);
      rungMeshes.push(hitBox);

      // Hydrogen Bonds
      const hBondsObj = buildHydrogenBonds(midpoint, unitDir, gapWidth, hBondCount);
      hBondsObj.name = "HBonds";
      rungGroup.add(hBondsObj);

      // Chemical Atom cluster beads
      const bead1 = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 10, 10),
        new THREE.MeshStandardMaterial({ color: BASE_COLORS[base1], roughness: 0.3, metalness: 0.3 })
      );
      bead1.position.copy(base1Center);
      rungGroup.add(bead1);

      const bead2 = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 10, 10),
        new THREE.MeshStandardMaterial({ color: BASE_COLORS[base2], roughness: 0.3, metalness: 0.3 })
      );
      bead2.position.copy(base2Center);
      rungGroup.add(bead2);

      // 3D Badges (A, T, C, G)
      const label1 = createBaseLetterSprite(base1, BASE_COLORS[base1]);
      label1.position.copy(base1Center).add(new THREE.Vector3(0, 0.45, 0));
      label1.scale.set(1.4, 1.4, 1.4);
      label1.name = "BaseLabel";
      rungGroup.add(label1);

      const label2 = createBaseLetterSprite(base2, BASE_COLORS[base2]);
      label2.position.copy(base2Center).add(new THREE.Vector3(0, 0.45, 0));
      label2.scale.set(1.4, 1.4, 1.4);
      label2.name = "BaseLabel";
      rungGroup.add(label2);

      rungsGroup.add(rungGroup);
    }
  }

  // --------------------------------------------------------------------------
  // Hydrogen Bonds Generator (2 for A-T, 3 for C-G)
  // --------------------------------------------------------------------------
  function buildHydrogenBonds(center, unitDir, gapWidth, count) {
    const group = new THREE.Group();
    const perp = new THREE.Vector3(0, 1, 0);
    const spacing = 0.22;
    const halfGap = gapWidth * 0.5;

    const startOffsets = count === 2 ? [-spacing * 0.5, spacing * 0.5] : [-spacing, 0, spacing];

    const hBondMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x00d2d3,
      emissiveIntensity: 0.7,
      roughness: 0.2,
      metalness: 0.8
    });

    for (let k = 0; k < count; k++) {
      const vOffset = perp.clone().multiplyScalar(startOffsets[k]);
      const pStart = new THREE.Vector3().copy(center).addScaledVector(unitDir, -halfGap).add(vOffset);
      const pEnd = new THREE.Vector3().copy(center).addScaledVector(unitDir, halfGap).add(vOffset);

      for (let s = 0; s <= 2; s++) {
        const t = s / 2;
        const beadPos = new THREE.Vector3().lerpVectors(pStart, pEnd, t);
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), hBondMat);
        bead.position.copy(beadPos);
        group.add(bead);
      }
    }

    return group;
  }

  // --------------------------------------------------------------------------
  // 3. Antiparallel Direction Indicators
  // --------------------------------------------------------------------------
  function buildAntiparallelIndicators(H, R, totalAngle, strandAngleOffset) {
    // Strand 1: 5' (bottom) to 3' (top)
    const thetaBottom1 = -0.5 * totalAngle;
    const p1Bottom = new THREE.Vector3(R * Math.cos(thetaBottom1), -H / 2 - 1.4, R * Math.sin(thetaBottom1));
    const thetaTop1 = 0.5 * totalAngle;
    const p1Top = new THREE.Vector3(R * Math.cos(thetaTop1), H / 2 + 1.4, R * Math.sin(thetaTop1));

    const badge1Bottom = createTerminalSprite("5'", "Strand 1 Start (5')", STRAND_COLORS.strand1);
    badge1Bottom.position.copy(p1Bottom);
    antiparallelGroup.add(badge1Bottom);

    const badge1Top = createTerminalSprite("3'", "Strand 1 End (3')", STRAND_COLORS.strand1);
    badge1Top.position.copy(p1Top);
    antiparallelGroup.add(badge1Top);

    // Strand 2: 3' (bottom) to 5' (top) (Antiparallel!)
    const thetaBottom2 = thetaBottom1 + strandAngleOffset;
    const p2Bottom = new THREE.Vector3(R * Math.cos(thetaBottom2), -H / 2 - 1.4, R * Math.sin(thetaBottom2));
    const thetaTop2 = thetaTop1 + strandAngleOffset;
    const p2Top = new THREE.Vector3(R * Math.cos(thetaTop2), H / 2 + 1.4, R * Math.sin(thetaTop2));

    const badge2Bottom = createTerminalSprite("3'", "Strand 2 End (3')", STRAND_COLORS.strand2);
    badge2Bottom.position.copy(p2Bottom);
    antiparallelGroup.add(badge2Bottom);

    const badge2Top = createTerminalSprite("5'", "Strand 2 Start (5')", STRAND_COLORS.strand2);
    badge2Top.position.copy(p2Top);
    antiparallelGroup.add(badge2Top);

    // Directional Arrow Cones mounted along strands to show antiparallel polarity
    buildPolarityArrowCones(H, R, totalAngle, strandAngleOffset);

    // Particle flow
    buildAntiparallelFlowParticles();
  }

  function buildPolarityArrowCones(H, R, totalAngle, strandAngleOffset) {
    const coneGeo = new THREE.ConeGeometry(0.35, 0.9, 10);
    const coneMat1 = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: STRAND_COLORS.strand1,
      emissiveIntensity: 0.8
    });
    const coneMat2 = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: STRAND_COLORS.strand2,
      emissiveIntensity: 0.8
    });

    const arrowSteps = 4;
    for (let k = 1; k <= arrowSteps; k++) {
      const t = k / (arrowSteps + 1);
      const y = -H / 2 + t * H;
      const th = (t - 0.5) * totalAngle;

      // Strand 1 arrow pointing upward (5' -> 3')
      const p1 = new THREE.Vector3(R * Math.cos(th), y, R * Math.sin(th));
      const cone1 = new THREE.Mesh(coneGeo, coneMat1);
      cone1.position.copy(p1);
      // Tangent direction for upward flow
      const dt = 0.01;
      const nextY = -H / 2 + (t + dt) * H;
      const nextTh = (t + dt - 0.5) * totalAngle;
      const nextP1 = new THREE.Vector3(R * Math.cos(nextTh), nextY, R * Math.sin(nextTh));
      const dir1 = new THREE.Vector3().subVectors(nextP1, p1).normalize();
      const q1 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir1);
      cone1.setRotationFromQuaternion(q1);
      antiparallelGroup.add(cone1);

      // Strand 2 arrow pointing downward (5' at top -> 3' at bottom)
      const p2 = new THREE.Vector3(R * Math.cos(th + strandAngleOffset), y, R * Math.sin(th + strandAngleOffset));
      const cone2 = new THREE.Mesh(coneGeo, coneMat2);
      cone2.position.copy(p2);
      // Inverted direction for opposite antiparallel flow
      const prevY = -H / 2 + (t - dt) * H;
      const prevTh = (t - dt - 0.5) * totalAngle + strandAngleOffset;
      const prevP2 = new THREE.Vector3(R * Math.cos(prevTh), prevY, R * Math.sin(prevTh));
      const dir2 = new THREE.Vector3().subVectors(prevP2, p2).normalize();
      const q2 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir2);
      cone2.setRotationFromQuaternion(q2);
      antiparallelGroup.add(cone2);
    }
  }

  function buildAntiparallelFlowParticles() {
    const particleCount = 40;
    const geo1 = new THREE.BufferGeometry();
    const geo2 = new THREE.BufferGeometry();
    const pos1 = new Float32Array(particleCount * 3);
    const pos2 = new Float32Array(particleCount * 3);

    geo1.setAttribute('position', new THREE.BufferAttribute(pos1, 3));
    geo2.setAttribute('position', new THREE.BufferAttribute(pos2, 3));

    const mat1 = new THREE.PointsMaterial({
      color: 0x9b59b6,
      size: 0.65,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending
    });

    const mat2 = new THREE.PointsMaterial({
      color: 0x00d2d3,
      size: 0.65,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending
    });

    flowParticles1 = new THREE.Points(geo1, mat1);
    flowParticles2 = new THREE.Points(geo2, mat2);

    antiparallelGroup.add(flowParticles1);
    antiparallelGroup.add(flowParticles2);
  }

  // --------------------------------------------------------------------------
  // Utility: Orient Cylinder
  // --------------------------------------------------------------------------
  function orientCylinder(mesh, p1, p2) {
    const p = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    mesh.position.copy(p);

    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    mesh.scale.set(1, len, 1);

    const up = new THREE.Vector3(0, 1, 0);
    const orientation = new THREE.Quaternion();
    orientation.setFromUnitVectors(up, dir.normalize());
    mesh.setRotationFromQuaternion(orientation);
  }

  // --------------------------------------------------------------------------
  // Sprites: Base Badges & Terminals
  // --------------------------------------------------------------------------
  function createBaseLetterSprite(letter, hexColor) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, 128, 128);

    const colorStr = '#' + new THREE.Color(hexColor).getHexString();
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 15, 28, 0.88)';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = colorStr;
    ctx.stroke();

    ctx.font = 'bold 58px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(letter, 64, 66);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(spriteMat);
    return sprite;
  }

  function createTerminalSprite(text, tooltip, hexColor) {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 80;
    const ctx = canvas.getContext('2d');

    const colorStr = '#' + new THREE.Color(hexColor).getHexString();

    ctx.beginPath();
    drawRoundedRect(ctx, 10, 10, 140, 60, 28);
    ctx.fillStyle = colorStr;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.font = 'bold 36px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text + " END", 80, 42);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(3.4, 1.7, 1.0);
    sprite.userData = { tooltip };
    return sprite;
  }

  // --------------------------------------------------------------------------
  // Visualization Style (Detailed Base-Pair View vs Simplified Strand View)
  // --------------------------------------------------------------------------
  function setVisualizationStyle(style) {
    if (state.visStyle === style) return;
    state.visStyle = style;
    playClickSound(520, 0.05);

    const btnDetailed = document.getElementById('btn-style-detailed');
    const btnSimplified = document.getElementById('btn-style-simplified');
    const badge = document.getElementById('style-badge');
    const desc = document.getElementById('style-mode-text');

    if (style === 'detailed') {
      btnDetailed.classList.add('active');
      btnSimplified.classList.remove('active');
      badge.textContent = 'Detailed';
      desc.textContent = 'Showing individual chemical bonds, hydrogen bridges, and color-coded rungs.';
    } else {
      btnDetailed.classList.remove('active');
      btnSimplified.classList.add('active');
      badge.textContent = 'Simplified';
      desc.textContent = 'Hiding inner rungs to highlight the overall geometric spiral of the outer backbones.';
      // Close inspector if open
      if (state.lockedRung) {
        unhighlightRung(state.lockedRung);
        state.lockedRung = null;
      }
      hideInspectorCard();
    }

    applyVisualizationStyle();
  }

  function applyVisualizationStyle() {
    const isDetailed = state.visStyle === 'detailed';

    // Simplified view hides the inner rungs
    if (rungsGroup) {
      rungsGroup.visible = isDetailed;
    }

    if (rungsGroup && isDetailed) {
      rungsGroup.traverse(child => {
        if (child.name === 'HBonds') {
          child.visible = state.showHBonds;
        }
        if (child.name === 'BaseLabel') {
          child.visible = state.showLabels;
        }
      });
    }

    if (antiparallelGroup) {
      antiparallelGroup.visible = state.showAntiparallel;
    }

    // Enhance backbone materials in simplified mode to accentuate geometric spiral
    if (backbonesGroup) {
      backbonesGroup.traverse(mesh => {
        if (mesh.isMesh && (mesh.name === 'Strand_1_5to3' || mesh.name === 'Strand_2_3to5')) {
          if (!isDetailed) {
            mesh.material.emissiveIntensity = 0.6;
            mesh.material.roughness = 0.15;
            mesh.material.metalness = 0.55;
          } else {
            mesh.material.emissiveIntensity = 0.3;
            mesh.material.roughness = 0.22;
            mesh.material.metalness = 0.35;
          }
        }
      });
    }
  }

  // --------------------------------------------------------------------------
  // Metrics UI
  // --------------------------------------------------------------------------
  function updateMetricsUI(bpCount) {
    const elBpCount = document.getElementById('metric-bp-count');
    const elTurns = document.getElementById('turns-display');
    const elPitch = document.getElementById('metric-pitch');

    if (elBpCount) elBpCount.textContent = bpCount;
    if (elTurns) elTurns.textContent = state.helicalTurns.toFixed(2) + ' turns';
    if (elPitch) {
      const pitchNm = (3.4 * (2.5 / state.helicalTurns)).toFixed(1);
      elPitch.textContent = `${pitchNm} nm/turn`;
    }
  }

  // --------------------------------------------------------------------------
  // Raycast Hover & Inspection
  // --------------------------------------------------------------------------
  function onPointerMove(event) {
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    if (state.visStyle !== 'detailed') return;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(rungMeshes, false);

    if (intersects.length > 0) {
      const hit = intersects[0].object;
      const rungGroup = hit.userData.parentRung;

      if (rungGroup && rungGroup !== state.hoveredRung && rungGroup !== state.lockedRung) {
        unhighlightRung(state.hoveredRung);
        highlightRung(rungGroup, false);
        state.hoveredRung = rungGroup;
        showInspectorCard(rungGroup.userData);
      }
    } else {
      if (state.hoveredRung && !state.lockedRung) {
        unhighlightRung(state.hoveredRung);
        state.hoveredRung = null;
        hideInspectorCard();
      }
    }
  }

  function onCanvasClick(event) {
    if (event.target.closest('.control-panel') ||
        event.target.closest('.base-legend') ||
        event.target.closest('.app-header') ||
        event.target.closest('.inspector-card') ||
        event.target.closest('.modal-backdrop')) {
      return;
    }

    if (state.visStyle !== 'detailed') return;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(rungMeshes, false);

    if (intersects.length > 0) {
      playClickSound(660, 0.05);
      const hit = intersects[0].object;
      const rungGroup = hit.userData.parentRung;

      if (state.lockedRung === rungGroup) {
        unhighlightRung(state.lockedRung);
        state.lockedRung = null;
        hideInspectorCard();
      } else {
        if (state.lockedRung) unhighlightRung(state.lockedRung);
        highlightRung(rungGroup, true);
        state.lockedRung = rungGroup;
        showInspectorCard(rungGroup.userData, true);
      }
    } else {
      if (state.lockedRung) {
        unhighlightRung(state.lockedRung);
        state.lockedRung = null;
        hideInspectorCard();
      }
    }
  }

  function highlightRung(rungGroup, isLocked) {
    if (!rungGroup) return;
    rungGroup.traverse(child => {
      if (child.isMesh && child.material && child.material.emissive) {
        child.userData.origEmissive = child.material.emissive.getHex();
        child.userData.origEmissiveIntensity = child.material.emissiveIntensity;
        child.material.emissive.setHex(0xffffff);
        child.material.emissiveIntensity = isLocked ? 0.95 : 0.65;
      }
    });
  }

  function unhighlightRung(rungGroup) {
    if (!rungGroup) return;
    rungGroup.traverse(child => {
      if (child.isMesh && child.material && child.material.emissive && child.userData.origEmissive !== undefined) {
        child.material.emissive.setHex(child.userData.origEmissive);
        child.material.emissiveIntensity = child.userData.origEmissiveIntensity;
      }
    });
  }

  function showInspectorCard(data, isLocked) {
    const card = document.getElementById('inspector-card');
    if (!card) return;

    document.getElementById('insp-index').textContent = `Rung #${data.index} (Base Pair)`;
    document.getElementById('insp-pair-name').textContent =
      `${BASE_NAMES[data.base1].name} (${data.base1}) ${data.isAT ? '=' : '≡'} ${BASE_NAMES[data.base2].name} (${data.base2})`;

    const elLeft = document.getElementById('insp-base-left');
    elLeft.textContent = `${BASE_NAMES[data.base1].name} (${data.base1}) • ${BASE_NAMES[data.base1].type}`;
    elLeft.className = `color-${data.base1.toLowerCase()}`;

    const elRight = document.getElementById('insp-base-right');
    elRight.textContent = `${BASE_NAMES[data.base2].name} (${data.base2}) • ${BASE_NAMES[data.base2].type}`;
    elRight.className = `color-${data.base2.toLowerCase()}`;

    document.getElementById('insp-hbonds').textContent =
      data.isAT ? '2 Hydrogen Bonds (A=T: N-H...O, N-H...N)' : '3 Hydrogen Bonds (C≡G: O...H-N, N-H...N, N-H...O)';

    document.getElementById('insp-angle').textContent = `${data.angleDeg}°`;

    card.classList.remove('hidden');
  }

  function hideInspectorCard() {
    if (state.lockedRung) return;
    const card = document.getElementById('inspector-card');
    if (card) card.classList.add('hidden');
  }

  // --------------------------------------------------------------------------
  // Base Filter (Legend Clicks)
  // --------------------------------------------------------------------------
  function setBaseFilter(baseChar) {
    playClickSound(480, 0.04);
    if (state.filteredBase === baseChar) {
      state.filteredBase = null;
      document.querySelectorAll('.base-chip').forEach(c => c.classList.remove('filtered-active'));
      resetBaseHighlight();
      return;
    }

    state.filteredBase = baseChar;
    document.querySelectorAll('.base-chip').forEach(c => {
      c.classList.toggle('filtered-active', c.getAttribute('data-base') === baseChar);
    });

    if (!rungsGroup) return;

    rungsGroup.children.forEach(rungGroup => {
      const b1 = rungGroup.userData.base1;
      const b2 = rungGroup.userData.base2;
      const matches = (b1 === baseChar || b2 === baseChar);

      rungGroup.traverse(child => {
        if (child.isMesh && child.material) {
          if (matches) {
            child.material.opacity = 1.0;
            child.material.transparent = false;
            if (child.material.emissive) child.material.emissiveIntensity = 0.55;
          } else {
            child.material.transparent = true;
            child.material.opacity = 0.12;
            if (child.material.emissive) child.material.emissiveIntensity = 0.05;
          }
        }
      });
    });
  }

  function resetBaseHighlight() {
    if (!rungsGroup) return;
    rungsGroup.children.forEach(rungGroup => {
      rungGroup.traverse(child => {
        if (child.isMesh && child.material) {
          child.material.transparent = false;
          child.material.opacity = 1.0;
          if (child.material.emissive) child.material.emissiveIntensity = 0.3;
        }
      });
    });
  }

  // --------------------------------------------------------------------------
  // Camera Presets
  // --------------------------------------------------------------------------
  function setCameraPreset(presetName) {
    playClickSound(580, 0.04);
    document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));

    switch (presetName) {
      case 'isometric':
        document.getElementById('cam-isometric')?.classList.add('active');
        animateCameraTo(0, 3, 38, 0, 0, 0);
        break;
      case 'side':
        document.getElementById('cam-side')?.classList.add('active');
        animateCameraTo(38, 0, 0, 0, 0, 0);
        break;
      case 'axial':
        document.getElementById('cam-axial')?.classList.add('active');
        animateCameraTo(0, 42, 0.1, 0, 0, 0);
        break;
      case 'reset':
        document.getElementById('cam-isometric')?.classList.add('active');
        animateCameraTo(0, 3, 38, 0, 0, 0);
        state.rotationSpeed = 1.0;
        state.isPaused = false;
        updateSpeedUI();
        break;
    }
  }

  function animateCameraTo(x, y, z, tx, ty, tz) {
    const startPos = camera.position.clone();
    const endPos = new THREE.Vector3(x, y, z);
    const startTarget = controls.target.clone();
    const endTarget = new THREE.Vector3(tx, ty, tz);

    const startTime = performance.now();
    const duration = 700;

    function step(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1.0);
      const ease = 0.5 - Math.cos(progress * Math.PI) / 2;

      camera.position.lerpVectors(startPos, endPos, ease);
      controls.target.lerpVectors(startTarget, endTarget, ease);
      controls.update();

      if (progress < 1.0) {
        requestAnimationFrame(step);
      }
    }
    requestAnimationFrame(step);
  }

  // --------------------------------------------------------------------------
  // UI Event Bindings
  // --------------------------------------------------------------------------
  function bindUIEvents() {
    // 1. Visualization Style
    document.getElementById('btn-style-detailed')?.addEventListener('click', () => setVisualizationStyle('detailed'));
    document.getElementById('btn-style-simplified')?.addEventListener('click', () => setVisualizationStyle('simplified'));

    // 2. Rotation Speed
    const speedSlider = document.getElementById('slider-speed');
    speedSlider?.addEventListener('input', (e) => {
      state.rotationSpeed = parseFloat(e.target.value);
      state.isPaused = (state.rotationSpeed === 0);
      updateSpeedUI();
    });

    document.getElementById('btn-pause')?.addEventListener('click', () => {
      playClickSound(450, 0.04);
      togglePause();
    });

    document.getElementById('btn-reverse')?.addEventListener('click', () => {
      playClickSound(600, 0.04);
      state.rotationDirection *= -1;
    });

    document.querySelectorAll('.preset-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        playClickSound(520, 0.04);
        const val = parseFloat(pill.getAttribute('data-speed'));
        state.rotationSpeed = val;
        state.isPaused = (val === 0);
        updateSpeedUI();
      });
    });

    // 3. Helical Turns
    const turnsSlider = document.getElementById('slider-turns');
    turnsSlider?.addEventListener('input', (e) => {
      state.helicalTurns = parseFloat(e.target.value);
      rebuildDNA();
    });

    // Camera Buttons
    document.getElementById('cam-isometric')?.addEventListener('click', () => setCameraPreset('isometric'));
    document.getElementById('cam-side')?.addEventListener('click', () => setCameraPreset('side'));
    document.getElementById('cam-axial')?.addEventListener('click', () => setCameraPreset('axial'));
    document.getElementById('cam-reset')?.addEventListener('click', () => setCameraPreset('reset'));

    // Display Toggles
    document.getElementById('chk-antiparallel')?.addEventListener('change', (e) => {
      state.showAntiparallel = e.target.checked;
      if (antiparallelGroup) antiparallelGroup.visible = state.showAntiparallel;
    });

    document.getElementById('chk-hbonds')?.addEventListener('change', (e) => {
      state.showHBonds = e.target.checked;
      applyVisualizationStyle();
    });

    document.getElementById('chk-labels')?.addEventListener('change', (e) => {
      state.showLabels = e.target.checked;
      applyVisualizationStyle();
    });

    document.getElementById('chk-grooves')?.addEventListener('change', (e) => {
      state.showGrooves = e.target.checked;
      rebuildDNA();
    });

    // Base Chips
    document.querySelectorAll('.base-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const base = chip.getAttribute('data-base');
        setBaseFilter(base);
      });
    });

    // Inspector Close
    document.getElementById('btn-close-inspector')?.addEventListener('click', () => {
      if (state.lockedRung) unhighlightRung(state.lockedRung);
      state.lockedRung = null;
      hideInspectorCard();
    });

    // Panel Collapse
    const panel = document.getElementById('control-panel');
    document.getElementById('btn-collapse-panel')?.addEventListener('click', () => {
      panel?.classList.toggle('collapsed');
    });

    // Fullscreen
    document.getElementById('btn-fullscreen')?.addEventListener('click', toggleFullscreen);

    // Guide Modal
    const modal = document.getElementById('info-modal');
    document.getElementById('btn-info')?.addEventListener('click', () => modal?.classList.remove('hidden'));
    document.getElementById('btn-close-modal')?.addEventListener('click', () => modal?.classList.add('hidden'));
    modal?.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
  }

  function togglePause() {
    state.isPaused = !state.isPaused;
    if (!state.isPaused && state.rotationSpeed === 0) {
      state.rotationSpeed = 1.0;
    }
    updateSpeedUI();
  }

  function updateSpeedUI() {
    const slider = document.getElementById('slider-speed');
    const display = document.getElementById('speed-display');
    const iconPause = document.getElementById('icon-pause');
    const iconPlay = document.getElementById('icon-play');

    if (slider) slider.value = state.isPaused ? 0 : state.rotationSpeed;
    if (display) {
      display.textContent = state.isPaused ? 'Paused (0.0×)' : `${state.rotationSpeed.toFixed(1)}×`;
    }

    if (iconPause && iconPlay) {
      if (state.isPaused) {
        iconPause.classList.add('hidden');
        iconPlay.classList.remove('hidden');
      } else {
        iconPause.classList.remove('hidden');
        iconPlay.classList.add('hidden');
      }
    }

    document.querySelectorAll('.preset-pill').forEach(pill => {
      const val = parseFloat(pill.getAttribute('data-speed'));
      const active = (!state.isPaused && Math.abs(val - state.rotationSpeed) < 0.1) || (state.isPaused && val === 0);
      pill.classList.toggle('active', active);
    });
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }

  function onKeyDown(e) {
    if (e.code === 'Space') {
      e.preventDefault();
      togglePause();
    }
    if (e.key === 'Escape') {
      document.getElementById('info-modal')?.classList.add('hidden');
      if (state.lockedRung) {
        unhighlightRung(state.lockedRung);
        state.lockedRung = null;
        hideInspectorCard();
      }
    }
  }

  function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  // --------------------------------------------------------------------------
  // Animation Loop
  // --------------------------------------------------------------------------
  let lastTime = performance.now();

  function animate(currentTime = performance.now()) {
    requestAnimationFrame(animate);

    const delta = (currentTime - lastTime) / 1000;
    lastTime = currentTime;

    // 1. Continuous rotation around central vertical axis
    if (!state.isPaused && dnaRootGroup) {
      const rotDelta = delta * 0.45 * state.rotationSpeed * state.rotationDirection;
      dnaRootGroup.rotation.y += rotDelta;
    }

    // 2. Antiparallel flow animation along backbones
    if (state.showAntiparallel && flowParticles1 && flowParticles2) {
      updateAntiparallelFlow(currentTime);
    }

    // 3. OrbitControls
    controls.update();

    // 4. Render
    renderer.render(scene, camera);
  }

  function updateAntiparallelFlow(now) {
    const H = state.helixHeight;
    const R = state.helixRadius;
    const totalAngle = state.helicalTurns * Math.PI * 2;
    const strandAngleOffset = state.showGrooves ? (144 * Math.PI / 180) : Math.PI;

    const count = 40;
    const pos1 = flowParticles1.geometry.attributes.position.array;
    const pos2 = flowParticles2.geometry.attributes.position.array;

    const speed1 = (now * 0.00035) % 1.0;
    const speed2 = (1.0 - ((now * 0.00035) % 1.0));

    for (let i = 0; i < count; i++) {
      // Strand 1: 5' to 3' (travels bottom -> top)
      const t1 = (speed1 + i / count) % 1.0;
      const y1 = -H / 2 + t1 * H;
      const th1 = (t1 - 0.5) * totalAngle;
      pos1[i * 3 + 0] = R * Math.cos(th1);
      pos1[i * 3 + 1] = y1;
      pos1[i * 3 + 2] = R * Math.sin(th1);

      // Strand 2: Antiparallel (travels top -> bottom)
      const t2 = (speed2 + i / count) % 1.0;
      const y2 = -H / 2 + t2 * H;
      const th2 = (t2 - 0.5) * totalAngle + strandAngleOffset;
      pos2[i * 3 + 0] = R * Math.cos(th2);
      pos2[i * 3 + 1] = y2;
      pos2[i * 3 + 2] = R * Math.sin(th2);
    }

    flowParticles1.geometry.attributes.position.needsUpdate = true;
    flowParticles2.geometry.attributes.position.needsUpdate = true;
  }

  // --------------------------------------------------------------------------
  // Cleanup
  // --------------------------------------------------------------------------
  function disposeHierarchy(obj) {
    obj.traverse(child => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach(m => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    });
  }

  // --------------------------------------------------------------------------
  // Startup
  // --------------------------------------------------------------------------
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
