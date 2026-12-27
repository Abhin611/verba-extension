// A microphone track with the computer's own sound removed, so VERBA hears itself and videos less.
let track = null;

export async function cleanTrack() {
  if (track?.readyState === 'live') return track;
  // "all" removes everything the computer plays. It is unreliable on Mac, which gets the ordinary kind.
  const echoCancellation = /Mac/.test(navigator.platform) ? true : 'all';
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation, noiseSuppression: true, autoGainControl: true } });
  return (track = stream.getAudioTracks()[0]);
}
export const release = () => { track?.stop(); track = null; };
