/**
 * main.js — Renderer entry point
 * Wires together MidiLoader, AudioEngine, MidiRenderer, UIController.
 */

class App {
  constructor() {
    this.loader     = new MidiLoader();
    this.audio      = new AudioEngine();
    this.vizRenderer = null;
    this.ui         = null;

    // State
    this.midiData    = null;
    this.duration    = 0;
    this.isPlaying   = false;
    this.loopMode    = false;
    this.animId      = null;
    this.lastTime    = null;
    this.simTime     = 0; // simulated time for when audio isn't syncing yet

    this._init();
  }

  _init() {
    // Init UI controller
    this.ui = new UIController(this);

    // Init Canvas Renderer
    const canvas   = document.getElementById('viz-canvas');
    this.vizRenderer = new MidiRenderer(canvas);

    // Welcome screen drag & drop
    const dropZone  = document.getElementById('drop-zone');
    const browseBtn = document.getElementById('browse-btn');
    const backBtn   = document.getElementById('back-btn');
    const openBtn   = document.getElementById('open-btn');
    const playBtn   = document.getElementById('play-btn');
    const resetBtn  = document.getElementById('reset-btn');

    // Drag & drop on welcome
    dropZone.addEventListener('dragover', e => {
      e.preventDefault();
      dropZone.classList.add('drag-over');
    });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
    dropZone.addEventListener('drop', async e => {
      e.preventDefault();
      dropZone.classList.remove('drag-over');
      await Tone.start();
      const file = e.dataTransfer.files[0];
      if (file && (file.name.endsWith('.mid') || file.name.endsWith('.midi'))) {
        await this._loadFromFile(file);
      }
    });
    dropZone.addEventListener('click', () => browseBtn.click());

    // Export video button
    const exportBtn = document.getElementById('export-btn');
    if (exportBtn) {
      exportBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        await Tone.start();
        await this.startExport();
      });
    }

    // File browse button
    browseBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      await Tone.start();
      await this._openFileDialog();
    });

    // Also allow drag & drop on the player screen canvas
    document.getElementById('viz-canvas').addEventListener('dragover', e => e.preventDefault());
    document.getElementById('viz-canvas').addEventListener('drop', async e => {
      e.preventDefault();
      await Tone.start();
      const file = e.dataTransfer.files[0];
      if (file && (file.name.endsWith('.mid') || file.name.endsWith('.midi'))) {
        await this._loadFromFile(file);
      }
    });

    // Back button
    backBtn.addEventListener('click', () => {
      this._stopPlayback();
      this._showScreen('welcome-screen');
    });

    // Open button in player
    openBtn.addEventListener('click', async () => {
      await Tone.start();
      await this._openFileDialog();
    });

    // Play/Pause
    playBtn.addEventListener('click', () => this.togglePlay());

    // Reset
    resetBtn.addEventListener('click', () => this.reset());

    // Background canvas particles
    this._initBgCanvas();

    // Welcome screen also accepts drop
    document.getElementById('welcome-screen').addEventListener('dragover', e => e.preventDefault());
    document.getElementById('welcome-screen').addEventListener('drop', async e => {
      e.preventDefault();
      await Tone.start();
      const file = e.dataTransfer.files[0];
      if (file) await this._loadFromFile(file);
    });
  }

  // ── File Loading ───────────────────────────────────────────────

  async _openFileDialog() {
    if (!window.electronAPI) {
      alert('Electron API bulunamadı!');
      return;
    }
    const result = await window.electronAPI.openFileDialog();
    if (result) {
      await this._loadBuffer(result.buffer, result.name);
    }
  }

  async _loadFromFile(file) {
    const buffer = await file.arrayBuffer();
    await this._loadBuffer(buffer, file.name);
  }

  async _loadBuffer(buffer, name) {
    this.ui.showLoading(true);
    this._stopPlayback();

    try {
      // Audio engine should already be started/inited by the user gesture handlers,
      // but we ensure it here just in case.
      if (!this.audio.isReady) {
        await this.audio.init();
      }

      // Parse MIDI
      const data = await this.loader.load(buffer);
      this.midiData = data;
      this.duration = data.duration;

      // Load into renderer
      this.vizRenderer.loadData(data.notes, data.channels, data.duration);

      // Load into audio
      this.audio.loadNotes(data.notes, data.channels);
      this.audio.setVolume(parseInt(document.getElementById('volume-slider').value) / 100);

      // Update UI
      const meta = `${data.bpm} BPM · ${data.channels.length} kanal · ${data.totalNotes} nota`;
      this.ui.setFileInfo(name, meta);
      this.ui.buildChannelPanel(data.channels);
      this.ui.updateProgress(0, data.duration);

      // Switch to player screen
      this._showScreen('player-screen');

      // Auto-play
      this._startAnimationLoop();
      this._startPlayback();

    } catch (err) {
      console.error(err);
      alert('MIDI yüklenirken hata: ' + err.message);
    } finally {
      this.ui.showLoading(false);
    }
  }

  // ── Playback ───────────────────────────────────────────────────

  _startPlayback() {
    this.isPlaying = true;
    this.audio.play();
    this.ui.setPlayState(true);
  }

  _stopPlayback() {
    this.isPlaying = false;
    this.audio.pause();
    this.ui.setPlayState(false);
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
  }

  togglePlay() {
    if (!this.midiData) return;
    if (this.isPlaying) {
      this._stopPlayback();
      this._startAnimationLoop(); // keep drawing while paused
    } else {
      this._startPlayback();
    }
  }

  reset() {
    if (!this.midiData) return;
    const wasPlaying = this.isPlaying;
    this._stopPlayback();
    this.audio.stop();
    this.audio.seek(0);
    this.ui.updateProgress(0, this.duration);
    this.vizRenderer.draw(0);
    if (wasPlaying) {
      this._startPlayback();
    }
    this._startAnimationLoop();
  }

  seek(seconds) {
    if (!this.midiData) return;
    seconds = Math.max(0, Math.min(this.duration, seconds));
    this.audio.seek(seconds);
    this.ui.updateProgress(seconds, this.duration);
    this.vizRenderer.draw(seconds);
  }

  getCurrentTime() {
    return this.audio.getCurrentTime();
  }

  onChannelMuteChange() {
    // Reload audio with new mute state
    if (this.midiData) {
      const wasPlaying = this.isPlaying;
      const currentT = this.audio.getCurrentTime();
      this._stopPlayback();
      this.audio.loadNotes(this.midiData.notes, this.midiData.channels);
      this.audio.seek(currentT);
      if (wasPlaying) this._startPlayback();
      this._startAnimationLoop();
    }
  }

  // ── Animation Loop ─────────────────────────────────────────────

  _startAnimationLoop() {
    if (this.animId) cancelAnimationFrame(this.animId);

    const tick = () => {
      if (!this.midiData) return;

      const t = this.audio.getCurrentTime();

      // Check end of song
      if (t >= this.duration && this.isPlaying) {
        if (this.isExporting) {
          this.isExporting = false;
          if (this.mediaRecorder) this.mediaRecorder.stop();
          this._stopPlayback();
          this.audio.stop();
          this.vizRenderer.draw(this.duration);
          this.ui.updateProgress(this.duration, this.duration);
          return;
        }

        if (this.loopMode) {
          this.reset();
          return;
        } else {
          this._stopPlayback();
          this.audio.stop();
          this.vizRenderer.draw(this.duration);
          this.ui.updateProgress(this.duration, this.duration);
          return;
        }
      }

      this.vizRenderer.draw(t);
      this.ui.updateProgress(t, this.duration);

      this.animId = requestAnimationFrame(tick);
    };

    this.animId = requestAnimationFrame(tick);
  }

  // ── Screens ────────────────────────────────────────────────────

  _showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
  }

  async startExport() {
    if (!this.midiData) return;
    if (this.isExporting) return;

    // Reset playback
    this.reset();

    // Set up canvas stream
    const canvas = document.getElementById('viz-canvas');
    const videoStream = canvas.captureStream(60);

    // Set up audio stream from Tone
    const dest = Tone.context.createMediaStreamDestination();
    Tone.getDestination().connect(dest);
    const audioStream = dest.stream;

    // Combine tracks
    const combinedStream = new MediaStream([
      ...videoStream.getVideoTracks(),
      ...audioStream.getAudioTracks()
    ]);

    // Create MediaRecorder with H264 (hardware encoding) and extremely high bitrate
    let mimeType = 'video/webm;codecs=h264';
    if (!MediaRecorder.isTypeSupported(mimeType)) {
      mimeType = 'video/webm;codecs=vp8,opus';
    }

    this.mediaRecorder = new MediaRecorder(combinedStream, { 
      mimeType: mimeType,
      videoBitsPerSecond: 30000000 // 30 Mbps for flawless quality
    });
    this.recordedChunks = [];

    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        this.recordedChunks.push(e.data);
      }
    };

    this.mediaRecorder.onstop = async () => {
      this.ui.showLoading(true, "Video Kaydediliyor...");
      const blob = new Blob(this.recordedChunks, { type: 'video/webm' });
      const arrayBuffer = await blob.arrayBuffer();

      // Disconnect audio capture
      Tone.getDestination().disconnect(dest);

      try {
        if (window.electronAPI && window.electronAPI.saveVideoFile) {
          await window.electronAPI.saveVideoFile(arrayBuffer);
          alert('Video başarıyla kaydedildi!');
        } else {
          alert('Video kaydetme desteklenmiyor.');
        }
      } catch (err) {
        if (err.message !== 'Canceled') {
          alert('Video kaydedilirken hata oluştu: ' + err.message);
        }
      } finally {
        this.ui.showLoading(false);
      }
    };

    // Show UI loading overlay as a recording indicator
    this.ui.showLoading(true, "Video Kaydediliyor (Lütfen bekleyin)...");

    // Start recording and playback
    this.mediaRecorder.start();
    this._startPlayback();
    this.isExporting = true;
  }

  // ── Background Particle Canvas (welcome screen) ────────────────

  _initBgCanvas() {
    const canvas = document.getElementById('bg-canvas');
    const ctx = canvas.getContext('2d');
    let particles = [];
    let animId;

    const resize = () => {
      canvas.width  = canvas.parentElement.clientWidth;
      canvas.height = canvas.parentElement.clientHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const COLORS = ['#FF6B6B','#4ECDC4','#45B7D1','#DDA0DD','#FFEAA7','#96CEB4'];

    for (let i = 0; i < 60; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 3 + 1,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        alpha: Math.random() * 0.5 + 0.2
      });
    }

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      particles.forEach(p => {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
      animId = requestAnimationFrame(draw);
    };

    draw();
  }
}

// Boot
window.addEventListener('DOMContentLoaded', () => {
  window._app = new App();
});
