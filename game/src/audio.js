// Small original WebAudio cues — a step, a strike, a chime for gear — with no
// audio files and no network. Created on the first key press, as browsers ask.
let context = null;

function tone(freq, length, type = "sine", gain = 0.08, delay = 0) {
  if (!context) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    context = new Ctor();
  }
  if (context.state === "suspended") context.resume();
  const osc = context.createOscillator();
  const amp = context.createGain();
  const t = context.currentTime + delay;
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(amp).connect(context.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

export function cue(kind) {
  if (kind === "gear" || kind === "objective") {
    tone(784, 0.25);
    tone(1175, 0.35, "sine", 0.08, 0.1);
  } else if (kind === "strike" || kind === "shove") {
    tone(220, 0.16, "triangle", 0.11);
  } else if (kind === "hurt" || kind === "brace") {
    tone(165, 0.22, "triangle", 0.1);
  } else if (kind === "eat") {
    tone(392, 0.18, "sine", 0.07);
    tone(523, 0.24, "sine", 0.07, 0.09);
  } else if (kind === "region") {
    tone(523, 0.2);
    tone(659, 0.28, "sine", 0.07, 0.09);
  }
}
