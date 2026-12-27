// Keeps the numbered options in view until one is chosen.
export function createChoices(list) {
  return labels => {
    list.replaceChildren(...labels.map(text => Object.assign(document.createElement('li'), { textContent: text })));
    list.hidden = !labels.length;
  };
}
