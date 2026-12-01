# QuantumPhysicXR Suite

An interactive 3D & WebXR physics suite built with **Three.js**, unifying three simulations under a single portal for Desktop and Meta Quest 3 (with hand tracking).

## Included Experiences

| Route | Experience | Description |
| :--- | :--- | :--- |
| `/` | **QuantumPhysicXR Hub** | Unified landing portal linking to all three simulations |
| `/cosmic-zoom/` | **Cosmic Zoom** | 9-stage scale journey from the observable universe down to quarks, plus an interactive [3D DNA Lab](/cosmic-zoom/dna.html) |
| `/quantum-xr/` | **Quantum XR — Double Slit** | Young's Double-Slit Experiment with live wave interference, observer wavefunction collapse, and quantum theory modules |
| `/schrodinger/` | **Schrödinger's Cat** | Interactive quantum superposition & measurement simulation (seal chamber, radioactive decay, quantum peek, and observe) |

## Run Locally

```powershell
cd QuantumPhysicXR-Site
npm run dev
```

Or using Python:

```powershell
python -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

## Hosting & WebXR Notes

- **Zero build step:** All dependencies (`three` builds & `examples/jsm`) are vendored under each project's `vendor/three/` directory.
- **Deploy anywhere:** Works out of the box on **GitHub Pages**, **Cloudflare Pages**, **Netlify**, or **Vercel** with `/` as the publish directory.
- **HTTPS required for WebXR:** Meta Quest Browser requires HTTPS to launch WebXR sessions (provided automatically by the static hosts above).
