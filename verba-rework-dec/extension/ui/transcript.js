// The large-text record of what was heard and said.
import { redact } from './redact.js';

export function createTranscript(list) {
  return (text, who) => {
    const li = document.createElement('li');
    li.textContent = who === 'you' ? redact(text) : text;
    li.className = who;
    list.append(li);
    while (list.children.length > 100) list.firstChild.remove();
    li.scrollIntoView({ block: 'nearest' });
  };
}
