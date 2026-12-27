// The button that downloads Chrome's on-device model, and a line saying whether it can be used.
import { state, install } from '../understanding/model.js';

const TEXT = {
  available: 'Smarter understanding is on. It runs on this computer.',
  downloadable: 'Smarter understanding can be downloaded (several GB, once).',
  downloading: 'Smarter understanding is downloading. Press the button to see progress.',
  unavailable: 'Smarter understanding is not available on this computer or browser.',
};

export async function setupModel(button, line) {
  const show = async () => {
    const now = await state();
    line.textContent = TEXT[now] || '';
    button.hidden = now === 'available' || now === 'unavailable';
  };
  button.onclick = async () => {
    try { await install(percent => (line.textContent = `Downloading: ${percent}%`)); }
    catch (e) { line.textContent = 'The download did not work: ' + e.message; return; }
    show();
  };
  show();
}
