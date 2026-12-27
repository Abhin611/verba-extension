// The fallback for sentences the rules miss: ask the model, then check its answer.
import { suggest } from './model.js';
import { accept, chatReply, maySend } from './guard.js';

export async function understand(sentence, note) {
  if (!maySend(sentence)) return null;
  const answer = await suggest(sentence).catch(() => null);
  const command = answer?.command;
  if (!command || command === 'none') return null;
  if (command === 'chat') { const reply = chatReply(answer.reply); return reply ? { intent: 'chat', reply } : null; }
  const cmd = accept(command, sentence);
  if (cmd) note(`I took that as: ${command}`);
  return cmd;
}
