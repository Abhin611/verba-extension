// Commands about the conversation itself: stop, rest, help, repeat, speed.
import { HELP } from '../core/help.js';
import { hush, changeRate } from '../voice/speak.js';

export function talking(ctx) {
  const { speak, dialogue, sleep, wake } = ctx;

  return {
    stop: async () => { dialogue.clear(); hush(); },
    sleep: () => sleep(speak),
    wake: () => wake(speak),
    help: () => speak(HELP),
    chat: c => speak(c.reply),
    thanks: () => speak('Thank you. What shall I do next?'),
    hello: () => speak('Yes, I am listening.'),
    chat_scroll: c => ctx.scrollChat(c.dir),
    setup_speech: async () => speak(await ctx.setupSpeech()),
    repeat: () => speak(ctx.last() || 'I have not said anything yet.'),
    yes: () => speak('There is nothing waiting for a yes.'),
    no: () => { dialogue.clear(); speak('Cancelled.'); },
    rate: c => { changeRate(c.dir); speak(`Speaking ${c.dir}.`); },
  };
}
