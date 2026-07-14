/**
 * midi-loader.js
 * Parses MIDI ArrayBuffer using @tonejs/midi and returns a normalized data model.
 */

const GM_INSTRUMENTS = [
  "Acoustic Grand Piano","Bright Acoustic Piano","Electric Grand Piano","Honky-tonk Piano",
  "Electric Piano 1","Electric Piano 2","Harpsichord","Clavinet","Celesta","Glockenspiel",
  "Music Box","Vibraphone","Marimba","Xylophone","Tubular Bells","Dulcimer","Drawbar Organ",
  "Percussive Organ","Rock Organ","Church Organ","Reed Organ","Accordion","Harmonica",
  "Tango Accordion","Acoustic Guitar (nylon)","Acoustic Guitar (steel)","Electric Guitar (jazz)",
  "Electric Guitar (clean)","Electric Guitar (muted)","Overdriven Guitar","Distortion Guitar",
  "Guitar Harmonics","Acoustic Bass","Electric Bass (finger)","Electric Bass (pick)",
  "Fretless Bass","Slap Bass 1","Slap Bass 2","Synth Bass 1","Synth Bass 2","Violin","Viola",
  "Cello","Contrabass","Tremolo Strings","Pizzicato Strings","Orchestral Harp","Timpani",
  "String Ensemble 1","String Ensemble 2","Synth Strings 1","Synth Strings 2","Choir Aahs",
  "Voice Oohs","Synth Choir","Orchestra Hit","Trumpet","Trombone","Tuba","Muted Trumpet",
  "French Horn","Brass Section","Synth Brass 1","Synth Brass 2","Soprano Sax","Alto Sax",
  "Tenor Sax","Baritone Sax","Oboe","English Horn","Bassoon","Clarinet","Piccolo","Flute",
  "Recorder","Pan Flute","Blown Bottle","Shakuhachi","Whistle","Ocarina","Lead 1 (square)",
  "Lead 2 (sawtooth)","Lead 3 (calliope)","Lead 4 (chiff)","Lead 5 (charang)","Lead 6 (voice)",
  "Lead 7 (fifths)","Lead 8 (bass+lead)","Pad 1 (new age)","Pad 2 (warm)","Pad 3 (polysynth)",
  "Pad 4 (choir)","Pad 5 (bowed)","Pad 6 (metallic)","Pad 7 (halo)","Pad 8 (sweep)",
  "FX 1 (rain)","FX 2 (soundtrack)","FX 3 (crystal)","FX 4 (atmosphere)","FX 5 (brightness)",
  "FX 6 (goblins)","FX 7 (echoes)","FX 8 (sci-fi)","Sitar","Banjo","Shamisen","Koto",
  "Kalimba","Bagpipe","Fiddle","Shanai","Tinkle Bell","Agogo","Steel Drums","Woodblock",
  "Taiko Drum","Melodic Tom","Synth Drum","Reverse Cymbal","Guitar Fret Noise","Breath Noise",
  "Seashore","Bird Tweet","Telephone Ring","Helicopter","Applause","Gunshot"
];

const CHANNEL_COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4',
  '#FFEAA7', '#DDA0DD', '#FF8C42', '#6BCB77',
  '#F7A8B8', '#A8D8EA', '#B5EAD7', '#FFD93D',
  '#C9B1FF', '#FF9ED2', '#87CEEB', '#F0A500'
];

class MidiLoader {
  constructor() {
    this.midiData = null;
    this.notes = [];      // flat list of all notes
    this.channels = [];   // channel info
    this.duration = 0;    // total seconds
    this.bpm = 120;
    this.timeSignature = [4, 4];
  }

  /**
   * Load and parse MIDI from ArrayBuffer.
   * Returns the parsed data model.
   */
  async load(arrayBuffer) {
    try {
      this.midiData = new Midi(arrayBuffer);
      return this._buildModel();
    } catch (e) {
      throw new Error('MIDI parse hatası: ' + e.message);
    }
  }

  _buildModel() {
    const midi = this.midiData;
    this.bpm = midi.header.tempos.length > 0 ? Math.round(midi.header.tempos[0].bpm) : 120;
    this.timeSignature = midi.header.timeSignatures.length > 0
      ? [midi.header.timeSignatures[0].timeSignature[0], midi.header.timeSignatures[0].timeSignature[1]]
      : [4, 4];

    this.notes = [];
    this.channels = [];
    let maxTime = 0;

    const channelMap = new Map(); // channel index → channel info

    midi.tracks.forEach((track, trackIdx) => {
      const chIndex = track.channel !== undefined ? track.channel : trackIdx % 16;
      const color = CHANNEL_COLORS[chIndex % CHANNEL_COLORS.length];

      if (!channelMap.has(chIndex)) {
        const instrName = track.instrument
          ? (track.instrument.name || GM_INSTRUMENTS[track.instrument.number] || 'Bilinmiyor')
          : (chIndex === 9 ? 'Drums' : 'Piano');

        channelMap.set(chIndex, {
          index: chIndex,
          name: instrName,
          color: color,
          muted: false,
          noteCount: 0,
          trackIndex: trackIdx
        });
      }

      track.notes.forEach(note => {
        const endTime = note.time + note.duration;
        if (endTime > maxTime) maxTime = endTime;

        this.notes.push({
          midi: note.midi,           // 0–127
          time: note.time,           // seconds (start)
          duration: note.duration,   // seconds
          velocity: note.velocity,   // 0–1
          channel: chIndex,
          color: color,
          active: false
        });

        channelMap.get(chIndex).noteCount++;
      });
    });

    this.duration = maxTime;
    this.channels = Array.from(channelMap.values()).sort((a, b) => a.index - b.index);

    // Sort notes by start time
    this.notes.sort((a, b) => a.time - b.time);

    return {
      notes: this.notes,
      channels: this.channels,
      duration: this.duration,
      bpm: this.bpm,
      timeSignature: this.timeSignature,
      totalNotes: this.notes.length
    };
  }

  getChannelColor(chIndex) {
    return CHANNEL_COLORS[chIndex % CHANNEL_COLORS.length];
  }
}

window.MidiLoader = MidiLoader;
window.CHANNEL_COLORS = CHANNEL_COLORS;
window.GM_INSTRUMENTS = GM_INSTRUMENTS;
