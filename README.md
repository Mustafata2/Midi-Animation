<div align="center">
  <img src="https://raw.githubusercontent.com/mustafa/animusic/main/assets/logo.png" alt="Animusic Logo" width="120" />
  <h1>Animusic 🎹✨</h1>
  <p><strong>A Next-Generation Music Animation Machine & MIDI Visualizer</strong></p>

  [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
  [![Electron](https://img.shields.io/badge/Electron-v28-9bf6ff?logo=electron&logoColor=black)](https://www.electronjs.org/)
  [![Tone.js](https://img.shields.io/badge/Audio-Tone.js-ffb4a2?logo=javascript&logoColor=black)](https://tonejs.github.io/)
</div>

<br/>

**Animusic** is a modern, high-performance desktop application that transforms your MIDI files into stunning visual experiences. Built with Electron, Canvas API, and Tone.js, it not only renders beautiful scrolling music notes but also allows you to export them into flawless 60 FPS YouTube-ready videos with hardware-accelerated H.264 encoding.

## 🌟 Features

- **Hardware-Accelerated Video Export**: One-click export to high-quality `.webm` (H.264, 60fps, 30Mbps) directly from the app. No extra software needed!
- **Epic Audio Engine**: Built-in `Tone.js` synthesizer with a professional **Freeverb** spatial echo for concert-hall sound quality.
- **Unique Visual Modes**:
  - **Waterfall Orientation**: Swap from classic horizontal scrolling to top-down Guitar Hero style.
  - **Constellation Mode**: Draw glowing laser strings connecting notes in the same channel.
  - **Physics Sparks**: Watch gravity-affected neon sparks fly off the notes as they play.
  - **Ripple Shockwaves**: Expanding water-like shockwaves emitted on every note strike.
  - **Audio Visualizer**: A massive real-time FFT spectrum analyzer acting as your background.
  - **Shape Styles**: Choose between Classic Bars, Rounded Capsules, Lasers, or Trails of Bubbles.
- **Lightning Fast**: 60 FPS rendering out of the box using optimized Canvas 2D operations.

## 🚀 Quick Start

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed (v18 or higher recommended).

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/animusic.git
   cd animusic
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the application locally:
   ```bash
   npm start
   ```

### Packaging for Release
To build a standalone executable for Windows:
```bash
npx @electron/packager . Animusic --platform=win32 --arch=x64 --overwrite
```
This will generate an `Animusic-win32-x64` folder containing the ready-to-use `.exe` application.

## 🎮 How to Use

1. **Load a MIDI**: Drag and drop any `.mid` or `.midi` file onto the welcome screen.
2. **Customize**: Use the bottom toolbar to adjust the Zoom, Speed, Reverb, and toggle various unique effects like Sparks, Ripples, and Constellation mode.
3. **Export**: Click the **Export Video** button in the top action bar. The app will replay your song automatically and save a gorgeous 60fps video directly to your PC, ready to be uploaded to YouTube!

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! 
Feel free to check the [issues page](https://github.com/yourusername/animusic/issues) if you want to contribute.

## 📝 License

This project is [MIT](LICENSE) licensed. Feel free to use it, modify it, and share your awesome music videos!
