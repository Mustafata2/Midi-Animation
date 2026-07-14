/**
 * renderer.js
 * 60fps Canvas animation engine — draws scrolling MIDI note bars MAM-style.
 */

class MidiRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    // Data
    this.notes = [];
    this.channels = [];
    this.duration = 0;

    // State
    this.currentTime = 0;
    this.isRunning = false;
    this.animId = null;

    // View settings
    this.zoom = 3;            // seconds visible to the right of "now" line
    this.nowLineX = 0.28;    // now-line position as fraction of canvas width
    this.nowLineY = 0.72;    // for waterfall (from top)
    this.minMidi = 21;        // A0
    this.maxMidi = 108;       // C8
    this.mode = 'classic';    // classic, rounded, laser, circles
    this.glowEnabled = true;

    // New Features
    this.orientation = 'horizontal'; // horizontal, waterfall
    this.sparksEnabled = false;
    this.ripplesEnabled = false;
    this.constellationEnabled = false;
    this.visualizerEnabled = false;

    // Effects state
    this.sparks = [];
    this.ripples = [];

    // Theme colors (updated by UI)
    this.nowLineColor = '#ffffff';
    this.bgColor = '#0a0a0f';

    this._resizeObserver = new ResizeObserver(() => this._resize());
    this._resizeObserver.observe(canvas.parentElement);
    this._resize();
  }

  _resize() {
    const parent = this.canvas.parentElement;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    this.canvas.width = w;
    this.canvas.height = h;
  }

  /**
   * Load new MIDI data into the renderer.
   */
  loadData(notes, channels, duration) {
    this.notes = notes;
    this.channels = channels;
    this.duration = duration;
    this._computeNoteRange();
    this.sparks = [];
    this.ripples = [];
  }

  _computeNoteRange() {
    if (this.notes.length === 0) { this.minMidi = 21; this.maxMidi = 108; return; }
    let lo = 127, hi = 0;
    this.notes.forEach(n => {
      if (n.midi < lo) lo = n.midi;
      if (n.midi > hi) hi = n.midi;
    });
    // Add padding
    this.minMidi = Math.max(0, lo - 3);
    this.maxMidi = Math.min(127, hi + 3);
  }

  _midiToCoord(midi) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const range = this.maxMidi - this.minMidi + 1;
    if (this.orientation === 'waterfall') {
      const noteW = w / range;
      return (midi - this.minMidi) * noteW;
    } else {
      const noteH = h / range;
      return (this.maxMidi - midi) * noteH;
    }
  }

  _noteThickness() {
    const range = this.maxMidi - this.minMidi + 1;
    if (this.orientation === 'waterfall') {
      return Math.max(2, this.canvas.width / range);
    } else {
      return Math.max(2, this.canvas.height / range);
    }
  }

  _timeToCoord(noteTime) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    
    if (this.orientation === 'waterfall') {
      const nowY = h * this.nowLineY;
      const secPerPx = this.zoom / nowY;
      return nowY - (noteTime - this.currentTime) / secPerPx;
    } else {
      const nowX = w * this.nowLineX;
      const secPerPx = this.zoom / (w * (1 - this.nowLineX));
      return nowX + (noteTime - this.currentTime) / secPerPx;
    }
  }

  _noteLength(duration) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (this.orientation === 'waterfall') {
      const nowY = h * this.nowLineY;
      const secPerPx = this.zoom / nowY;
      return Math.max(2, duration / secPerPx);
    } else {
      const secPerPx = this.zoom / (w * (1 - this.nowLineX));
      return Math.max(2, duration / secPerPx);
    }
  }

  /**
   * Main draw call — called every animation frame.
   */
  draw(currentTime) {
    this.currentTime = currentTime;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const thickness = this._noteThickness();

    // ── Background ────────────────────────────────────────────
    ctx.fillStyle = this.bgColor;
    ctx.fillRect(0, 0, w, h);

    // ── Audio Visualizer ──────────────────────────────────────
    if (this.visualizerEnabled && window.app && window.app.audio) {
      const data = window.app.audio.getFrequencyData();
      if (data) {
        ctx.fillStyle = 'rgba(78, 205, 196, 0.1)';
        const barWidth = w / data.length;
        for (let i = 0; i < data.length; i++) {
          const value = Math.max(0, (data[i] + 140) / 140);
          const barHeight = value * h * 0.8;
          ctx.fillRect(i * barWidth, h - barHeight, barWidth - 1, barHeight);
        }
      }
    }

    // ── Grid Lines ────────────────────────────────────────────
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let midi = this.minMidi; midi <= this.maxMidi; midi++) {
      if (midi % 12 === 0) {
        const c = this._midiToCoord(midi);
        ctx.beginPath();
        if (this.orientation === 'waterfall') {
          ctx.moveTo(c, 0); ctx.lineTo(c, h);
        } else {
          ctx.moveTo(0, c); ctx.lineTo(w, c);
        }
        ctx.stroke();
      }
    }

    // ── Processing Notes ──────────────────────────────────────
    const mutedSet = new Set(this.channels.filter(ch => ch.muted).map(ch => ch.index));
    const visibleRight = this.currentTime + this.zoom + 0.5;
    const visibleLeft = this.currentTime - (this.zoom * 4);

    const activeNotes = [];
    const lastNoteCoords = new Map();

    this.notes.forEach(note => {
      if (mutedSet.has(note.channel)) return;
      const noteEnd = note.time + note.duration;
      if (noteEnd < visibleLeft || note.time > visibleRight) return;

      const tc = this._timeToCoord(note.time);
      const len = this._noteLength(note.duration);
      const mc = this._midiToCoord(note.midi);
      const isActive = note.time <= currentTime && noteEnd >= currentTime;
      
      let x, y, bw, bh;
      if (this.orientation === 'waterfall') {
        x = mc;
        y = tc - len; // draws up towards top
        bw = thickness;
        bh = len;
      } else {
        x = tc;
        y = mc;
        bw = len;
        bh = thickness;
      }

      // Constellation
      if (this.constellationEnabled) {
        const cx = x + bw/2;
        const cy = y + bh/2;
        if (lastNoteCoords.has(note.channel)) {
          const last = lastNoteCoords.get(note.channel);
          ctx.beginPath();
          ctx.moveTo(last.x, last.y);
          ctx.lineTo(cx, cy);
          ctx.strokeStyle = note.color;
          ctx.globalAlpha = 0.2;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        lastNoteCoords.set(note.channel, {x: cx, y: cy});
      }

      if (isActive) {
        activeNotes.push({ note, x, y, bw, bh });
        
        // Effects Generation (only when newly active)
        if (note.time > this.currentTime - 0.05 && !note._effectTriggered) {
          note._effectTriggered = true;
          const hitX = this.orientation === 'waterfall' ? x + bw/2 : (w * this.nowLineX);
          const hitY = this.orientation === 'waterfall' ? (h * this.nowLineY) : y + bh/2;
          
          if (this.ripplesEnabled) {
            this.ripples.push({ x: hitX, y: hitY, color: note.color, radius: 0, alpha: 1 });
          }
          if (this.sparksEnabled) {
            for (let i = 0; i < 6; i++) {
              this.sparks.push({
                x: hitX, y: hitY,
                vx: (Math.random() - 0.5) * 8,
                vy: (Math.random() - 0.5) * 8 - 2,
                life: 1.0, color: note.color
              });
            }
          }
        }
      } else if (note._effectTriggered && note.time > this.currentTime) {
        // Reset flag if scrubbed back
        note._effectTriggered = false;
      }

      const opacity = isActive ? 0.5 + note.velocity * 0.5 : 0.35 + note.velocity * 0.3;
      ctx.globalAlpha = opacity;
      ctx.fillStyle = note.color;
      this._drawShape(ctx, x, y, bw, bh);
    });

    // ── Glow Pass ─────────────────────────────────────────────
    ctx.globalAlpha = 1;
    activeNotes.forEach(({ note, x, y, bw, bh }) => {
      if (this.glowEnabled) {
        const glow = ctx.createRadialGradient(
          x + bw/2, y + bh/2, 0,
          x + bw/2, y + bh/2, Math.max(bw, bh) * 1.5
        );
        glow.addColorStop(0, note.color + 'aa');
        glow.addColorStop(1, note.color + '00');
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = glow;
        const pad = Math.max(bw, bh);
        ctx.fillRect(x - pad, y - pad, bw + pad * 2, bh + pad * 2);
      }

      ctx.globalAlpha = 1;
      ctx.fillStyle = note.color;
      if (this.mode === 'laser') {
        if (this.orientation === 'waterfall') {
          this._drawShape(ctx, x + bw/2 - 1, y, 2, bh);
        } else {
          this._drawShape(ctx, x, y + bh/2 - 1, bw, 2);
        }
      } else {
        this._drawShape(ctx, x, y, bw, bh);
      }
    });

    // ── Now Line ──────────────────────────────────────────────
    ctx.strokeStyle = this.nowLineColor;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.9;
    ctx.shadowBlur = 12;
    ctx.shadowColor = this.nowLineColor;
    ctx.beginPath();
    
    let nowX = w * this.nowLineX;
    let nowY = h * this.nowLineY;
    
    if (this.orientation === 'waterfall') {
      ctx.moveTo(0, nowY); ctx.lineTo(w, nowY);
    } else {
      ctx.moveTo(nowX, 0); ctx.lineTo(nowX, h);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;

    // ── Effects Render ────────────────────────────────────────
    // Ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.radius += 4;
      r.alpha -= 0.03;
      if (r.alpha <= 0) {
        this.ripples.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = r.alpha;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    
    // Sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.3; // gravity
      p.life -= 0.02;
      if (p.life <= 0 || p.y > h || p.x > w || p.x < 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    
    ctx.globalAlpha = 1;
  }

  _drawShape(ctx, x, y, w, h) {
    if (w <= 0 || h <= 0) return;
    
    if (this.mode === 'rounded') {
      this._roundRect(ctx, x, y, w, h, Math.min(w, h) / 2);
    } 
    else if (this.mode === 'laser') {
      // Handled in draw loop core
      this._roundRect(ctx, x, y, w, h, Math.min(w, h) / 2);
    }
    else if (this.mode === 'circles') {
      const radius = Math.min(w, h) / 2;
      const spacing = radius * 1.5;
      const length = Math.max(w, h);
      const numCircles = Math.max(1, Math.floor(length / spacing));
      for (let i = 0; i < numCircles; i++) {
        const offset = radius + (i * spacing);
        const cx = this.orientation === 'waterfall' ? x + w/2 : x + offset;
        const cy = this.orientation === 'waterfall' ? y + offset : y + h/2;
        if (this.orientation === 'waterfall' && cy > y + h) continue;
        if (this.orientation !== 'waterfall' && cx > x + w) continue;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    else {
      // classic
      this._roundRect(ctx, x, y, w, h, Math.min(3, Math.min(w, h) / 3));
    }
  }

  _roundRect(ctx, x, y, w, h, r) {
    if (w < 0 || h < 0) return;
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fill();
  }

  setZoom(val) { this.zoom = val; }
  setMode(mode) { this.mode = mode; }
  setGlow(enabled) { this.glowEnabled = enabled; }
  
  setOrientation(val) { this.orientation = val; }
  setSparks(enabled) { this.sparksEnabled = enabled; }
  setRipples(enabled) { this.ripplesEnabled = enabled; }
  setConstellation(enabled) { this.constellationEnabled = enabled; }
  setVisualizer(enabled) { this.visualizerEnabled = enabled; }

  start() {
    this.isRunning = true;
  }

  stop() {
    this.isRunning = false;
    if (this.animId) { cancelAnimationFrame(this.animId); this.animId = null; }
  }

  destroy() {
    this.stop();
    this._resizeObserver.disconnect();
  }
}

window.MidiRenderer = MidiRenderer;
