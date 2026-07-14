/**
 * ui.js
 * All UI controls: themes, channel panel, progress bar, volume, speed, zoom.
 */

class UIController {
  constructor(app) {
    this.app = app;
    this.themes = ['neon', 'pastel', 'classic'];
    this.currentTheme = 0;

    // Elements
    this.progressBar   = document.getElementById('progress-bar');
    this.progressFill  = document.getElementById('progress-fill');
    this.progressThumb = document.getElementById('progress-thumb');
    this.timeCurrent   = document.getElementById('time-current');
    this.timeTotal     = document.getElementById('time-total');
    this.volumeSlider  = document.getElementById('volume-slider');
    this.volumeVal     = document.getElementById('volume-val');
    this.speedSelect   = document.getElementById('speed-select');
    this.zoomSlider    = document.getElementById('zoom-slider');
    this.zoomVal       = document.getElementById('zoom-val');
    this.reverbSlider  = document.getElementById('reverb-slider');
    this.reverbVal     = document.getElementById('reverb-val');
    this.modeSelect    = document.getElementById('mode-select');
    this.glowToggle    = document.getElementById('glow-toggle');
    
    this.orientSelect  = document.getElementById('orient-select');
    this.sparksToggle  = document.getElementById('sparks-toggle');
    this.ripplesToggle = document.getElementById('ripples-toggle');
    this.constToggle   = document.getElementById('constellation-toggle');
    this.vizToggle     = document.getElementById('visualizer-toggle');

    this.playIcon      = document.getElementById('play-icon');
    this.pauseIcon     = document.getElementById('pause-icon');
    this.fileName      = document.getElementById('file-name');
    this.midiMeta      = document.getElementById('midi-meta');
    this.channelList   = document.getElementById('channel-list');
    this.channelPanel  = document.getElementById('channel-panel');
    this.loopBtn       = document.getElementById('loop-btn');
    this.themeBtn      = document.getElementById('theme-btn');
    this.fullscreenBtn = document.getElementById('fullscreen-btn');

    this._isDraggingProgress = false;
    this._bindEvents();
  }

  _bindEvents() {
    // Volume
    this.volumeSlider.addEventListener('input', () => {
      const v = parseInt(this.volumeSlider.value) / 100;
      this.volumeVal.textContent = this.volumeSlider.value + '%';
      this.app.audio.setVolume(v);
    });

    // Speed
    this.speedSelect.addEventListener('change', () => {
      const s = parseFloat(this.speedSelect.value);
      this.app.audio.setSpeed(s);
    });

    // Zoom
    this.zoomSlider.addEventListener('input', () => {
      const z = parseFloat(this.zoomSlider.value);
      this.zoomVal.textContent = z + 'x';
      if (this.app.vizRenderer) this.app.vizRenderer.setZoom(z);
    });

    // Reverb
    this.reverbSlider.addEventListener('input', () => {
      const r = parseInt(this.reverbSlider.value) / 100;
      this.reverbVal.textContent = this.reverbSlider.value + '%';
      if (this.app.audio) this.app.audio.setReverb(r);
    });

    // Animation Mode
    this.modeSelect.addEventListener('change', () => {
      const mode = this.modeSelect.value;
      if (this.app.vizRenderer) this.app.vizRenderer.setMode(mode);
    });

    // Glow Toggle
    if (this.glowToggle) {
      this.glowToggle.addEventListener('change', () => {
        const enabled = this.glowToggle.checked;
        if (this.app.vizRenderer) this.app.vizRenderer.setGlow(enabled);
      });
    }

    // New Features
    if (this.orientSelect) {
      this.orientSelect.addEventListener('change', () => {
        if (this.app.vizRenderer) this.app.vizRenderer.setOrientation(this.orientSelect.value);
      });
    }
    if (this.sparksToggle) {
      this.sparksToggle.addEventListener('change', () => {
        if (this.app.vizRenderer) this.app.vizRenderer.setSparks(this.sparksToggle.checked);
      });
    }
    if (this.ripplesToggle) {
      this.ripplesToggle.addEventListener('change', () => {
        if (this.app.vizRenderer) this.app.vizRenderer.setRipples(this.ripplesToggle.checked);
      });
    }
    if (this.constToggle) {
      this.constToggle.addEventListener('change', () => {
        if (this.app.vizRenderer) this.app.vizRenderer.setConstellation(this.constToggle.checked);
      });
    }
    if (this.vizToggle) {
      this.vizToggle.addEventListener('change', () => {
        if (this.app.vizRenderer) this.app.vizRenderer.setVisualizer(this.vizToggle.checked);
      });
    }

    // Progress bar seek
    this.progressBar.addEventListener('mousedown', (e) => {
      this._isDraggingProgress = true;
      this._handleSeek(e);
    });
    document.addEventListener('mousemove', (e) => {
      if (this._isDraggingProgress) this._handleSeek(e);
    });
    document.addEventListener('mouseup', () => {
      this._isDraggingProgress = false;
    });

    // Theme toggle
    this.themeBtn.addEventListener('click', () => this.cycleTheme());

    // Fullscreen
    this.fullscreenBtn.addEventListener('click', () => this.toggleFullscreen());

    // Channel panel toggle
    document.getElementById('channel-panel-toggle').addEventListener('click', () => {
      this.channelPanel.classList.toggle('expanded');
      this.channelPanel.classList.toggle('collapsed');
    });

    // Loop button
    this.loopBtn.addEventListener('click', () => {
      this.app.loopMode = !this.app.loopMode;
      this.loopBtn.classList.toggle('active', this.app.loopMode);
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      switch(e.key) {
        case ' ':
          e.preventDefault();
          this.app.togglePlay();
          break;
        case 'r': case 'R':
          this.app.reset();
          break;
        case 'f': case 'F':
          this.toggleFullscreen();
          break;
        case 'ArrowRight':
          e.preventDefault();
          this.app.seek(this.app.getCurrentTime() + 5);
          break;
        case 'ArrowLeft':
          e.preventDefault();
          this.app.seek(this.app.getCurrentTime() - 5);
          break;
        case 'ArrowUp':
          e.preventDefault();
          this.volumeSlider.value = Math.min(100, parseInt(this.volumeSlider.value) + 5);
          this.volumeSlider.dispatchEvent(new Event('input'));
          break;
        case 'ArrowDown':
          e.preventDefault();
          this.volumeSlider.value = Math.max(0, parseInt(this.volumeSlider.value) - 5);
          this.volumeSlider.dispatchEvent(new Event('input'));
          break;
      }
    });
  }

  _handleSeek(e) {
    const rect = this.progressBar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const seekTime = ratio * this.app.duration;
    this.app.seek(seekTime);
  }

  setPlayState(isPlaying) {
    this.playIcon.style.display  = isPlaying ? 'none'  : 'block';
    this.pauseIcon.style.display = isPlaying ? 'block' : 'none';
  }

  updateProgress(currentTime, duration) {
    if (this._isDraggingProgress) return;
    const pct = duration > 0 ? (currentTime / duration) * 100 : 0;
    this.progressFill.style.width = pct + '%';
    this.progressThumb.style.left = pct + '%';
    this.timeCurrent.textContent = this._formatTime(currentTime);
    this.timeTotal.textContent   = this._formatTime(duration);
  }


  _formatTime(s) {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return m + ':' + String(sec).padStart(2, '0');
  }

  setFileInfo(name, meta) {
    this.fileName.textContent = name;
    this.midiMeta.textContent = meta;
  }

  buildChannelPanel(channels) {
    this.channelList.innerHTML = '';
    channels.forEach(ch => {
      const item = document.createElement('div');
      item.className = 'channel-item';
      item.dataset.channel = ch.index;
      item.innerHTML = `
        <div class="ch-dot" style="background:${ch.color}; box-shadow: 0 0 6px ${ch.color}88"></div>
        <span class="ch-name">${ch.name}</span>
        <span class="ch-count">${ch.noteCount} nota</span>
        <button class="ch-mute-btn" title="Mute/Unmute">🔊</button>
      `;

      const muteBtn = item.querySelector('.ch-mute-btn');
      muteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        ch.muted = !ch.muted;
        item.classList.toggle('muted', ch.muted);
        muteBtn.textContent = ch.muted ? '🔇' : '🔊';
        this.app.onChannelMuteChange();
      });

      this.channelList.appendChild(item);
    });
  }

  cycleTheme() {
    this.currentTheme = (this.currentTheme + 1) % this.themes.length;
    const theme = this.themes[this.currentTheme];
    document.body.dataset.theme = theme === 'neon' ? '' : theme;

    // Update now line color
    if (this.app.vizRenderer) {
      const styles = getComputedStyle(document.body);
      // Small delay for CSS vars to update
      setTimeout(() => {
        const nowColor = theme === 'classic' ? '#ffd700' : theme === 'pastel' ? '#ffe5f5' : '#ffffff';
        this.app.vizRenderer.nowLineColor = nowColor;
        const bgColor = theme === 'classic' ? '#000008' : theme === 'pastel' ? '#1a1025' : '#0a0a0f';
        this.app.vizRenderer.bgColor = bgColor;
      }, 50);
    }
  }

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  }

  showLoading(show, text = 'MIDI yükleniyor...') {
    const overlay = document.getElementById('loading-overlay');
    const p = overlay.querySelector('p');
    if (p) p.textContent = text;
    overlay.classList.toggle('hidden', !show);
  }
}

window.UIController = UIController;
