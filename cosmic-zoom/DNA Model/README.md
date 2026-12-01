# 3D Interactive DNA Double Helix Model

An interactive, 3D-animated molecular model of the DNA double helix built with Three.js and WebGL. It allows users to inspect the molecular structure of genetic material from different angles and levels of detail.

---

## 🔬 Visual Components of the Model

1. **Sugar-Phosphate Backbones**
   - Two continuous, twisting ribbons or strands form the outer frame of the molecule.
   - Run in opposite directions (**antiparallel**: 5'-to-3' and 3'-to-5') to keep the structure stable.
   - Features 3D terminal badges (`5'` and `3'`), directional arrow cones indicating polarity, and animated energy flow particles.
   - Incorporates realistic B-DNA helical geometry with **Major Grooves** (~216°) and **Minor Grooves** (~144°).

2. **Base-Pair Rungs**
   - Horizontal bars connect the two outer strands like the steps of a spiral ladder.
   - Strictly color-coded to represent the four chemical bases:
     - 🔴 **Adenine (A)** — Coral Red (`#FF4757`, Purine)
     - 🟡 **Thymine (T)** — Amber Gold (`#FFA502`, Pyrimidine)
     - 🔵 **Cytosine (C)** — Cyan Blue (`#00D2D3`, Pyrimidine)
     - 🟢 **Guanine (G)** — Emerald Green (`#2ED573`, Purine)
   - Follows strict Watson-Crick base pairing:
     - **A = T** paired via **2 Hydrogen Bonds**
     - **C ≡ G** paired via **3 Hydrogen Bonds** (for higher thermodynamic stability)

---

## 🎛️ Interactive Features

1. **Rotation Speed**
   - Adjusts how fast the DNA strand spins around its central vertical axis.
   - Range: **0.0× (Paused)** to **3.0×**.
   - Preset quick-buttons: *Pause (0×)*, *Slow (0.3×)*, *Normal (1.0×)*, *Fast (2.2×)*.
   - **Pause / Resume** button (or press `Spacebar`).
   - Slowing down or pausing allows you to closely inspect specific base-pair connections, while speeding it up highlights the continuous, symmetrical twist of the helix.
   - Reverse rotation direction button.

2. **Helical Turns**
   - Changes the number of complete 360-degree twists visible within the viewing frame (range: **1.0 to 5.0 turns**).
   - Increasing the turns compresses the helix to show a longer segment of DNA at once.
   - Decreasing them zooms in on a shorter, more stretched-out section of the ladder for close molecular examination.
   - Automatically recalculates and updates base-pair counts and helical pitch in real time.

3. **Visualization Style**
   - **Detailed Base-Pair View**: Displays individual chemical bonds, color-coded base rungs, hydrogen bond bridges, atom cluster beads, and nucleotide letter badges (`A`, `T`, `C`, `G`) for molecular study.
   - **Simplified Strand View**: Hides the inner rungs to highlight the overall geometric spiral of the outer backbones with enhanced luminous ribbon reflections.

4. **3D Inspection & Camera Controls**
   - **Mouse Orbit**: Left-click and drag to rotate in 3D around any axis.
   - **Mouse Pan**: Right-click and drag to translate the view.
   - **Mouse Zoom**: Scroll wheel to zoom in to inspect atomic bonds or zoom out for macro view.
   - **Base-Pair Hover & Lock**: Hover over any rung to view the chemical inspector card (names, purine/pyrimidine classification, formula, hydrogen bonds, and angle). Click to lock/pin.
   - **Interactive Base Filter**: Click on any base in the legend (A, T, C, or G) to highlight only those pairs in the 3D model.
   - **Camera Presets**: *Isometric*, *Side Profile*, *Axial (End-On looking straight down the helical axis)*, and *Reset View*.

---

## 🚀 How to Run

1. **Direct Browser**: Double-click `index.html` to open directly in Google Chrome, Microsoft Edge, Firefox, or Safari (fully functional offline).
2. **Local Server**: Run a lightweight server:
   ```bash
   python -m http.server 8000
   ```
   Open `http://localhost:8000` in your web browser.
