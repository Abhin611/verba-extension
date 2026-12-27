// Speech to text. Stays on this computer unless demo mode is switched on.
import { cleanTrack, release } from './microphone.js';
import { addHints } from './hints.js';

const Recognition = self.SpeechRecognition || self.webkitSpeechRecognition;
const LANGS = ['en-IN', 'en-US'];

export async function localLanguage() {
  if (!Recognition?.available) return null;
  for (const lang of LANGS) {
    if (await Recognition.available({ langs: [lang], processLocally: true }) === 'available') return lang;
  }
  return null;
}

export async function installLocal() {
  if (!Recognition?.install) return false;
  for (const lang of LANGS) {
    try { if (await Recognition.install({ langs: [lang], processLocally: true })) return true; } catch { /* try the next */ }
  }
  return false;
}

export function createListener({ onText, onInterim, onState, online, removeEcho = () => true }) {
  let wanted = false, rec = null, useTrack = true, useHints = true;
  async function start() {
    const lang = await localLanguage();
    if (!lang && !online()) return onState(false, 'Offline speech is not set up. Press "Set up offline speech".');
    if (!Recognition) return onState(false, 'This browser has no speech recognition.');
    rec = new Recognition();
    rec.lang = lang || 'en-IN';
    rec.continuous = true;
    rec.interimResults = true; // lets "stop" cut in before a sentence ends
    rec.processLocally = !!lang; // never silently falls back to a server
    if (lang && useHints) addHints(rec);
    rec.onstart = () => onState(true, lang ? 'Listening (on this computer)' : 'Listening (ONLINE: audio goes to Google)');
    rec.onresult = e => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript.trim();
        if (e.results[i].isFinal) onText(t); else onInterim?.(t);
      }
    };
    rec.onerror = e => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      // Drop whichever extra this computer cannot use; onend then starts again without it.
      if (e.error === 'phrases-not-supported') { useHints = false; return; }
      if (useTrack && e.error === 'audio-capture') { useTrack = false; return; }
      wanted = false;
      onState(false, `Microphone problem: ${e.error}`);
    };
    rec.onend = () => { if (wanted) start(); else onState(false); };
    const track = useTrack && removeEcho() ? await cleanTrack().catch(() => null) : null;
    if (!wanted) return;
    try { track ? rec.start(track) : rec.start(); }
    catch { useTrack = false; rec.start(); }
  }
  return {
    get on() { return wanted; },
    toggle() {
      wanted = !wanted;
      if (wanted) start(); else { rec?.stop(); release(); onState(false); }
    },
  };
}
