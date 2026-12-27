// The command list: each rule maps a way of saying something to an intent. Add new phrases here.
import { toNumber, asNumber } from './clean.js';
import { codeFrom } from '../details/codes.js';

const SEARCHABLE = '(youtube|pinterest|amazon|flipkart|wikipedia|this (?:site|page|website))';
const siteArg = s => (/^this/i.test(s) ? '' : s.toLowerCase());

const R = (re, intent, args = () => ({})) => ({ re, intent, args });

// A one-time code by its usual names. "PIN code" and "promo code" are not among them.
const CODE = '(?:otp|o t p|one[- ]?time (?:password|passcode|pin|code)|(?:(?:verification|confirmation|activation|sms|authentication|login) )?code)';
const INBOX = '(gmail|g mail|e-?mails?|mail|inbox|(?:text )?messages?|sms|texts?|phone|notifications?)';
const inboxArg = s => (/mail|inbox/i.test(s) ? 'gmail' : /message|sms|text/i.test(s) ? 'messages' : '');

export const RULES = [
  R(/^(stop|wait|quiet|be quiet|silence|shut up|enough|stop talking|stop speaking|stop reading)$/i, 'stop'),
  R(/^(stop|pause)( the| this)? (video|song|music|playing|playback)$/i, 'media', () => ({ action: 'pause' })),
  R(/^(stop listening|go to sleep|sleep|pause listening)$/i, 'sleep'),
  R(/^(start listening|wake up|resume listening)$/i, 'wake'),
  R(/^undo( that| it| this)?( last)?$|^undo (the |my )?last (fill|change|one|thing)$/i, 'undo'),
  R(/^(help|what can i say|what can you do)$/i, 'help'),
  R(/^(repeat|say that again|repeat that|pardon|come again)$/i, 'repeat'),
  R(/^(yes|yeah|yep|correct|go ahead|do it|sure|confirm)$/i, 'yes'),
  R(/^confirm payment$/i, 'confirm_payment'),
  R(/^approve( this)?( site| website)?$/i, 'approve'),
  R(/^(no|nope|cancel|never mind|nevermind|don't|do not)$/i, 'no'),

  R(/^(?:(?:switch|go|move|change)(?: to)? )?tab (?:number )?([a-z0-9]+)$|^(?:switch|go)(?: to)? (?:the )?([a-z0-9]+) tab$/i, 'tab_number',
    m => { const n = asNumber((m[1] || m[2]).toLowerCase()); return n ? { n } : null; }),
  R(/^close tab (?:number )?([a-z0-9]+)$/i, 'tab_number', m => { const n = asNumber(m[1].toLowerCase()); return n ? { n, close: true } : null; }),
  R(/^(?:(next|previous) tab|switch tabs?)$/i, 'tab_step', m => ({ step: m[1]?.toLowerCase() === 'previous' ? -1 : 1 })),
  R(/^(?=.*\bscroll)(?=.*\b(?:chat|conversation|options|list)\b).*\b(up|down)\b.*$/i, 'chat_scroll', m => ({ dir: m[1].toLowerCase() })),
  R(/^number (\d+|one|two|three|four|five|six|seven|eight|nine|ten)$/i, 'click_number', m => ({ n: toNumber(m[1].toLowerCase()) })),
  R(/^(\d{1,2})$/, 'click_number', m => ({ n: Number(m[1]), bare: true })),
  R(/^(close|dismiss|shut|remove)( the| this)? (pop[ -]?up|dialog|box|window|advertisement|ad)$/i, 'close_popup'),
  R(/^(close|dismiss)( it| that| this)?$|^close( button)?( number)? (\d+|one|two|three|four|five|six|seven|eight|nine|ten)$/i, 'close_popup', () => ({ general: true })),
  R(/^close (?:this |the )?(?:website|site|page)$/i, 'close_tab'),
  R(/^(more( options| results| choices)?|(show|read|give)( me)?( the)? (more|rest|next)( (options|results|choices|ones))?|other (options|results|ones)|next( (options|ones|three))?|none of (these|them)|something else)$/i, 'more_options'),
  R(/^(previous|earlier)( (options|results|ones|three))?$/i, 'previous_options'),
  R(/^close( the| this)? video$/i, 'back'),
  R(/^(skip|skip (the |this )?(ad|add|ads|advert|advertisement))$/i, 'skip_ad'),
  R(/^(un)?mute( the)?( video| sound| it)?$/i, 'media', m => ({ action: m[1] ? 'unmute' : 'mute' })),
  R(/^(volume up|louder|increase (the )?volume)$/i, 'media', () => ({ action: 'louder' })),
  R(/^(volume down|quieter|softer|(decrease|reduce|lower) (the )?volume)$/i, 'media', () => ({ action: 'quieter' })),
  R(/^(exit|leave|close|stop) full[ -]?screen$|^small screen$/i, 'media', () => ({ action: 'small' })),
  R(/^((go|make it|make the video) )?full[ -]?screen( mode)?$/i, 'media', () => ({ action: 'full' })),
  R(/^(minimi[sz]e|maximi[sz]e)( the| this)?( window| browser)?$/i, 'window', m => ({ state: /^min/i.test(m[1]) ? 'minimized' : 'maximized' })),
  R(/^set ?up( the)?( offline)? speech$/i, 'setup_speech'),
  R(/^(thank you|thanks|nice( memory| one| work| job)?|good( job| work)?|great|well done|that(?:'s| is) (nice|good))( verba)?$/i, 'thanks'),
  R(/^(hello|hi|hey|are you there|can you hear me)( verba)?$/i, 'hello'),
  R(/^forget (?:the |my )?(.+?)(?: website| site)?$/i, 'forget', m => ({ name: m[1] })),
  R(/^(read|summari[sz]e)( me)?( this| the)? (document|pdf|file)$|^what does (this|the) (document|pdf|file) say$/i, 'summarise'),
  R(/^(read|tell me|what are)( me)?( the)? instructions?( (in|of|on|for) (this|the) (document|pdf|page|form|file))?$/i, 'instructions'),
  R(/^(?:find |go to |open |click )?(?:the )?page (?:number )?(\d+|one|two|three|four|five|six|seven|eight|nine|ten)$/i, 'page_number', m => ({ n: toNumber(m[1].toLowerCase()) })),
  R(/^(?:find|look for|look up|get|show me|i need)(?: me)?(?: the)? (?:website|web site|site) (?:of |for )?(.+)$/i, 'site', m => ({ name: m[1] })),
  R(/^(?:find|look for|get|show me|i need)(?: me)?(?: the)? (.+?) (?:website|web site|official site)$/i, 'site', m => ({ name: m[1] })),
  R(/^(go )?back$|^(go to the )?previous page$/i, 'back'),
  R(/^(go )?forward$|^next page$/i, 'forward'),
  R(/^(reload|refresh)( the)?( page)?$/i, 'reload'),
  R(/^(scroll|go|move|page) (down|up)( a bit| more)?$/i, 'scroll', m => ({ dir: m[2].toLowerCase() })),
  R(/^(scroll|go|move) (to )?(the )?(top|bottom)( of the page)?$/i, 'scroll', m => ({ dir: m[4].toLowerCase() })),
  R(/^(open )?(a )?new tab$/i, 'new_tab'),
  R(/^close( this| the)? tab$/i, 'close_tab'),
  R(/^close (?:the |my )?(.+?)(?: website| site| tab| page)?$/i, 'close_named', m => ({ name: m[1] })),
  R(/^switch (?:to |back to )?(?:the |my )?(.+?)(?: website| site| tab| page)?$/i, 'switch_tab', m => ({ name: m[1] })),
  R(/^(reset|normal)( the)? (zoom|size)$|^zoom (back )?to normal$/i, 'zoom', () => ({ dir: 'reset' })),
  R(/^print( the| this)?( page)?$/i, 'print'),
  R(/^bookmark( it| this| the)?( page| site| website)?$|^save (this|the) (page|website|site)$/i, 'bookmark'),
  R(/^zoom (in|out)$|^make (it |the text )?(bigger|larger|smaller)$/i, 'zoom', m => ({ dir: /in|bigger|larger/i.test(m[1] || m[3]) ? 'in' : 'out' })),
  R(/^(speak |talk )?(slower|faster)$/i, 'rate', m => ({ dir: m[2].toLowerCase() })),

  R(/^(read|summari[sz]e|describe|explain)( me| out)?( this| the)?( page| website)?$|^what('s| is) (on )?(this|the) page( about)?$|^what is this page about$/i, 'summarise'),
  R(/^(read more|continue( reading)?|keep reading|tell me more)$/i, 'read_more'),
  R(/^(?!take me|go to|find).*\b(summary|summari[sz]e)\b|^(tell|describe|read|explain)\b.*\b(this|the) (web ?)?page\b|^what\b.*\b(this|the) (web ?)?page\b|^where am i$/i, 'summarise'),
  R(new RegExp(`^(?:get|read|find|fetch|take|copy|use|enter|check)(?: me)?(?: the| my)? ${CODE} (?:from|in|on)(?: the| my)? ${INBOX}$`, 'i'), 'mail_code', m => ({ from: inboxArg(m[1]) })),
  R(new RegExp(`^(?:check|look in|read)(?: the| my)? ${INBOX} for (?:the |a |my )?${CODE}$`, 'i'), 'mail_code', m => ({ from: inboxArg(m[1]) })),
  R(new RegExp(`^(?:the |my )?${CODE}(?: is| was)? (.+)$`, 'i'), 'code', m => (codeFrom(m[1]) ? { said: m[1] } : null)),
  R(new RegExp(`^(?:enter|type|fill|put|write|use)(?: in)?(?: the| my)? ${CODE}(?:(?: as| is)? (.+))?$`, 'i'), 'code', m => (!m[1] || codeFrom(m[1]) ? { said: m[1] || '' } : null)),
  R(new RegExp(`^(?:enter|type|fill|put|write|use)(?: in)? (.+?) (?:in|into|as|for)(?: the| my)? ${CODE}(?: box| field)?$`, 'i'), 'code', m => (codeFrom(m[1]) ? { said: m[1] } : null)),
  R(/^(log ?in|sign ?in) (for )?me$|^(log|sign) me ?in$|^fill my (login|password)( details)?$/i, 'login'),
  R(/^(?:enter|ender|type|fill|use|put)(?: in)? (?:the |my )?(?:email|e-mail|username|user name|email id)(?: address)? (?:as |is )?(.+?) (?:and )?(?:the |my )?password (?:as |is )?(.+)$/i,
    'credentials', m => ({ email: m[1], password: m[2] })),
  R(/^(?:enter|type|fill|put)(?: in)? (?:the |my )?password (?:as |is )?(.+)$/i, 'credentials', m => ({ email: '', password: m[1] })),
  // Boxes on a form. "check" can mean other things, so the skill passes it on when no such tick box exists.
  R(/^(tick|check|untick|uncheck|deselect|unselect)(?: the| my)? (.+?)(?: (?:tick ?box|check ?box|box))?$/i, 'tick', m => ({ name: m[2], on: !/^(un|de)/i.test(m[1]), text: m[0] })),
  R(/^(?:reset|clear|empty)(?: the| this| my)?(?: whole)? form$/i, 'reset_form'),
  R(/^(?:clear|empty)(?: the| my)? (.+?) (?:field|box)$/i, 'clear_box', m => ({ name: m[1] })),
  R(/^(?:submit|send)(?: the| this| my)? form$/i, 'submit_form', m => ({ text: m[0] })),
  R(/^(?:upload|attach)(?: the| my| a)? (.+)$/i, 'upload', m => ({ name: m[1], text: m[0] })),
  R(/^(?:find|search(?: for)?|look for)(?: the words?)? (.+?) (?:on|in) (?:this|the) page$/i, 'find_text', m => ({ text: m[1] })),
  R(/^(?:find|go to|open|click|select|use)(?: on)?(?: the)?(?: [a-z]+)? search (?:bar|box|field)$/i, 'focus_search'),
  R(/^(?:go to|jump to|move to|focus(?: on)?)(?: the| my)? (.+?) (?:field|box)$/i, 'focus_box', m => ({ name: m[1] })),
  R(/^find (?:me )?(?:the )?(?:web ?page|page|link|section) (?:that |to |for |about |of )?(?:does )?(.+)$/i, 'find_page', m => ({ topic: m[1] })),
  R(/^find (?:me )?(?:the )?(.+?) (?:web ?page|page|section|link)$/i, 'find_page', m => ({ topic: m[1] })),
  R(/^(read |list |what are )(me )?(the )?(headings|sections)$/i, 'headings'),
  R(/^read(?: me)?(?: the)? (?:(.+?) section|section (?:about|on|called|named)(?: the)? (.+))$/i, 'read_section', m => ({ name: m[1] || m[2] })),
  R(/^(show|hide|remove)( the)? numbers$/i, 'numbers', m => ({ show: m[1].toLowerCase() === 'show' })),

  R(/^(what does (this|the) form (ask|need)|list( the)? (fields|questions)|read( the)? form)$/i, 'list_fields'),
  R(/^lock( (my |the )?(vault|details))?$/i, 'lock'),
  R(/^(fill( (in|out))?( (this|the))? form (step by step|with me)|(help me )?fill( (in|out))?( (this|the))? form|ask me the questions)$/i, 'guided'),
  R(/^fill( in| out)?( (this|the)( form)?)?( (using|with))?( the| my)? (bank |account )(account )?details (of|for|from) (my )?(.+?)( bank| account)?$/i,
    'fill', m => ({ type: 'bank', name: m[12] })),
  R(/^fill( in| out)?( (this|the)( form)?)?( (using|with))?( the| my)? (.+?) (bank )?(account|bank)( details)?$/i,
    'fill', m => ({ type: 'bank', name: m[8] })),
  R(/^fill( in| out)?( (this|the)( form)?)?( (using|with))?( the| my)? (personal |basic )?(details|information|info)$/i,
    'fill', () => ({ type: 'personal', name: '' })),

  R(/^(?!take me|go to|find|search).*\bsaved (details|deets|data|info)\b/i, 'fill', () => ({ type: 'personal', name: '' })),
  R(/^(search|find) (on )?youtube (for )?(.+)$/i, 'youtube', m => ({ query: m[4] })),
  R(new RegExp(`^(?:in |on |go to |open )?${SEARCHABLE} (?:go and |and )?search (?:for )?(.+)$`, 'i'), 'search_here', m => ({ site: siteArg(m[1]), query: m[2] })),
  R(new RegExp(`^(?:go and )?search (?:for )?(.+?) (?:on|in) ${SEARCHABLE}$`, 'i'), 'search_here', m => ({ site: siteArg(m[2]), query: m[1] })),
  R(/^(search|find|look up|play|show me) (for )?(.+?) (on|in) youtube$/i, 'youtube', m => ({ query: m[3] })),
  R(/^(play|open|watch)( the)? (\S+) (video|result)$/i, 'video', m => ({ n: toNumber(m[3].toLowerCase()) })),
  R(/^(play|pause|resume)( the)?( video)?$/i, 'media', m => ({ action: m[1].toLowerCase() === 'pause' ? 'pause' : 'play' })),

  R(/^(type|enter|write) (.+?) (in|into) (the )?(.+?)( field| box)?$/i, 'type', m => ({ text: m[2], field: m[5] })),
  R(/^(type|write|enter) (.+)$/i, 'type', m => ({ text: m[2], field: '' })),

  R(/^(click|press|tap|select|choose|open)( on)?( the)?( link| button)?( number)? (\S+)$/i, 'click_number', m => {
    const n = toNumber(m[6].toLowerCase()); return n === null ? null : { n };
  }),
  R(/^(click|press|tap|select)( on)?( the)? (.+?)( link| button)?$/i, 'click_text', m => ({ text: m[4] })),

  R(/^(take me|go|navigate|bring me) to (the |a )?(page|section|part) (that |which |where i can |to |for |about |of |on )?(does |do |lets me )?(.+)$/i,
    'find_page', m => ({ topic: m[6] })),
  R(/^(take me|go|navigate|bring me) to (the )?(.+?) (page|section)$/i, 'find_page', m => ({ topic: m[3] })),
  R(/^find (me )?(the )?page (that |to |for |about )?(.+)$/i, 'find_page', m => ({ topic: m[4] })),
  R(/^(take me|go|navigate|bring me) to (the )?(website|site) (of |for )?(.+)$/i, 'site', m => ({ name: m[5] })),
  R(/^(take me|go|navigate|bring me) to (the )?(.+?)( website| site)?$/i, 'site', m => ({ name: m[3], maybeLink: !m[4] })),
  R(/^(open|visit|launch) (the )?(website |site )?(.+?)( website| site)?$/i, 'site', m => ({ name: m[4] })),

  R(/^(?:search (?:the )?(?:web|internet|online|google)|google|search on google) (?:for )?(.+)$/i, 'search', m => ({ query: m[1] })),
  R(/^(?:go and )?(?:search|look up)(?: for)? (.+)$/i, 'search_here', m => ({ site: '', query: m[1] })),
];
