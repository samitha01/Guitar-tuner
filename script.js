const elements = {
  startButton: document.getElementById('startButton'),
  noteDisplay: document.getElementById('noteDisplay'),
  statusText: document.getElementById('statusText'),
  accuracyBar: document.getElementById('accuracyBar'),
  accuracyFill: document.getElementById('accuracyFill'),
};

let audioContext;
let analyser;
let microphone;
let dataArray;
let isListening = false;
let animationId;

const guitarStrings = [
  { note: 'E', frequency: 82.41 },
  { note: 'A', frequency: 110.00 },
  { note: 'D', frequency: 146.83 },
  { note: 'G', frequency: 196.00 },
  { note: 'B', frequency: 246.94 },
  { note: 'E', frequency: 329.63 }
];

elements.startButton.addEventListener('click', toggleTuning);

async function toggleTuning() {
  if (!isListening) {
    await startTuning();
  } else {
    stopTuning();
  }
}

async function startTuning() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    });

    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    analyser = audioContext.createAnalyser();
    microphone = audioContext.createMediaStreamSource(stream);
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = 0.8;
    const bufferLength = analyser.frequencyBinCount;
    dataArray = new Uint8Array(bufferLength);

    microphone.connect(analyser);
    isListening = true;
    elements.startButton.textContent = 'Stop Tuning';
    elements.startButton.classList.add('listening');
    elements.statusText.textContent = '🎸 Listening... Play a string!';
    detectPitch();
  } catch (error) {
    elements.statusText.textContent = 'Microphone access denied.';
    console.error(error);
  }
}

function stopTuning() {
  if (audioContext) audioContext.close();
  if (animationId) cancelAnimationFrame(animationId);
  isListening = false;
  elements.startButton.textContent = 'Start Tuning';
  elements.startButton.classList.remove('listening');
  elements.statusText.textContent = 'Click "Start Tuning" and play a string';
  elements.noteDisplay.textContent = '--';
  elements.accuracyFill.style.width = '0%';
}

function detectPitch() {
  if (!isListening) return;
  analyser.getByteFrequencyData(dataArray);
  const frequency = findFundamentalFrequency();
  if (frequency > 50) {
    const closest = findClosestString(frequency);
    const cents = getCentsOffPitch(frequency, closest.frequency);
    elements.noteDisplay.textContent = closest.note;
    const accuracy = Math.max(0, 100 - Math.abs(cents * 2));
    elements.accuracyFill.style.width = `${accuracy}%`;

    if (Math.abs(cents) < 5) {
      elements.statusText.textContent = 'Perfect!';
    } else if (cents > 0) {
      elements.statusText.textContent = 'Too sharp. Please tune down';
    } else {
      elements.statusText.textContent = 'Too flat. Please tune up';
    }
  } else {
    elements.statusText.textContent = 'Play a string...';
    elements.accuracyFill.style.width = '0%';
  }
  animationId = requestAnimationFrame(detectPitch);
}

function findFundamentalFrequency() {
  const sampleRate = audioContext.sampleRate;
  const nyquist = sampleRate / 2;
  const binSize = nyquist / analyser.frequencyBinCount;
  let maxAmplitude = 0;
  let fundamentalBin = 0;
  const minBin = Math.floor(70 / binSize);
  const maxBin = Math.floor(400 / binSize);
  for (let i = minBin; i < maxBin && i < dataArray.length; i++) {
    if (dataArray[i] > maxAmplitude && dataArray[i] > 40) {
      maxAmplitude = dataArray[i];
      fundamentalBin = i;
    }
  }
  return fundamentalBin > 0 ? fundamentalBin * binSize : 0;
}

function findClosestString(frequency) {
  let closest = guitarStrings[0];
  let minDiff = Math.abs(frequency - closest.frequency);
  for (const string of guitarStrings) {
    const diff = Math.abs(frequency - string.frequency);
    if (diff < minDiff) {
      minDiff = diff;
      closest = string;
    }
  }
  return closest;
}

function getCentsOffPitch(frequency, targetFrequency) {
  return Math.round(1200 * Math.log2(frequency / targetFrequency));
}
