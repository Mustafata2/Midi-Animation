/**
 * audio.js
 * Tone.js audio engine — loads MIDI notes and plays them in sync with animation.
 */

class AudioEngine {
  constructor() {
    this.parts = [];
    this.sampler = null;
    this.isReady = false;
    this.volume = 0.8;
    this.speed = 1.0;
    this.reverbVal = 0;
    this._loaded = false;
  }

  async init() {
    if (this._loaded) return;

    // Use a free online piano soundfont (base64 encoded samples via CDN)
    return new Promise((resolve) => {
      console.log('Skipping MP3 SoundFont download to prevent renderer crash. Using PolySynth instead.');
      this._fallbackToSynth();
      resolve();
    });
  }

  _fallbackToSynth() {
    if (this.reverb) { this.reverb.dispose(); }
    if (this.fft) { this.fft.dispose(); }

    this.fft = new Tone.FFT(64);
    this.reverb = new Tone.Freeverb({ roomSize: 0.85, dampening: 4000 }).toDestination();
    this.reverb.connect(this.fft);
    this.reverb.wet.value = this.reverbVal;

    this.sampler = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.02, decay: 0.3, sustain: 0.4, release: 1.5 }
    }).connect(this.reverb); // The Reverb node mixes dry/wet and routes to destination
    this.isReady = true;
    this._loaded = true;
  }

  /**
   * Load notes into Tone.Transport Parts
   */
  loadNotes(notes, channels) {
    this._clearParts();
    if (!this.isReady) return;

    // Group notes by channel
    const mutedChannels = new Set(
      channels.filter(c => c.muted).map(c => c.index)
    );

    const validNotes = notes.filter(n => !mutedChannels.has(n.channel));

    // Create one big Tone.Part
    const events = validNotes.map(note => ({
      time: note.time,
      midi: note.midi,
      duration: Math.max(note.duration, 0.05),
      velocity: note.velocity
    }));

    const part = new Tone.Part((time, event) => {
      if (!this.sampler || !this.isReady) return;
      try {
        const noteName = Tone.Frequency(event.midi, 'midi').toNote();
        const vel = event.velocity * this.volume;
        this.sampler.triggerAttackRelease(noteName, event.duration, time, vel);
      } catch(e) { /* skip invalid notes */ }
    }, events);

    part.start(0);
    this.parts.push(part);
  }

  _clearParts() {
    this.parts.forEach(p => { try { p.dispose(); } catch(e){} });
    this.parts = [];
    Tone.Transport.stop();
    Tone.Transport.cancel();
    Tone.Transport.seconds = 0;
  }

  play() {
    if (!this.isReady) return;
    Tone.Transport.start();
  }

  pause() {
    Tone.Transport.pause();
  }

  stop() {
    Tone.Transport.stop();
    Tone.Transport.seconds = 0;
  }

  seek(seconds) {
    const wasPlaying = Tone.Transport.state === 'started';
    Tone.Transport.pause();
    Tone.Transport.seconds = Math.max(0, seconds);
    if (wasPlaying) Tone.Transport.start();
  }

  setVolume(val) {
    this.volume = val;
    if (this.sampler) {
      Tone.Destination.volume.value = Tone.gainToDb(val);
    }
  }

  setReverb(val) {
    this.reverbVal = val;
    if (this.reverb) {
      this.reverb.wet.value = val;
    }
  }

  getFrequencyData() {
    if (!this.fft) return null;
    return this.fft.getValue();
  }

  setSpeed(val) {
    this.speed = val;
    Tone.Transport.bpm.value = 120 * val; // relative speed via BPM
    // Better approach: use playbackRate
    Tone.Transport.playbackRate = val;
  }

  getCurrentTime() {
    return Tone.Transport.seconds;
  }

  getState() {
    return Tone.Transport.state;
  }

  dispose() {
    this._clearParts();
    if (this.sampler) { this.sampler.dispose(); }
    if (this.reverb) { this.reverb.dispose(); }
    if (this.fft) { this.fft.dispose(); }
  }
}

window.AudioEngine = AudioEngine;
