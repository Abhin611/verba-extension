# What each code file does

What you say goes: `voice` hears it → `understanding` works out what you meant → `core` picks a skill → `skills` does the task → `browser` and `page` act on the website → `voice` speaks the result.

All paths are inside `extension/`.

## Top level
| File | Purpose |
|---|---|
| manifest.json | Tells Chrome the extension's name, permissions and starting files |
| background.js | Opens the VERBA window when Chrome starts, on the toolbar icon or Alt+Shift+V |

## ui: what you see
| File | Purpose |
|---|---|
| ui/listener.html | Layout of the VERBA window |
| ui/listener.js | Connects microphone, speaker, screen and assistant; rest and wake |
| ui/transcript.js | The large-text log of the conversation |
| ui/choices.js | Keeps numbered options in view |
| ui/network.js | The "no internet" banner |
| ui/model-setup.js | The button that downloads the on-device model |
| ui/redact.js | Hides passwords in that log |
| ui/unlock-panel.js | Asks you to unlock: device unlock, typed passphrase or spoken passphrase |
| ui/ui.css | Sizes and colours |
| ui/options/options.html, options.js | The "My saved details" page |

## voice: ears and mouth
| File | Purpose |
|---|---|
| voice/recognise.js | Turns speech into text, on the computer |
| voice/speak.js | Reads answers aloud; stop and speed |
| voice/microphone.js | Microphone with the computer's own sound removed |
| voice/hints.js | Short words the recogniser is told to expect |
| voice/echo.js | Stops VERBA obeying its own voice |

## understanding: what you meant (rules first, an on-device model only as a fallback)
| File | Purpose |
|---|---|
| understanding/clean.js | Removes "please" and fillers, fixes common mishearings, reads number words |
| understanding/rules.js | The list of commands and their wordings. Add new phrases here |
| understanding/parse.js | Matches a sentence against the rules |
| understanding/summary.js | Picks summary and instruction sentences from documents |
| understanding/understand.js | When the rules miss, asks the on-device model |
| understanding/model.js | Talks to Chrome's built-in model |
| understanding/guard.js | Checks the model's answer before anything runs |
| understanding/match.js | Finds the link or button closest to your words |

## core: the coordinator
| File | Purpose |
|---|---|
| core/assistant.js | Receives each command and hands it to the right skill |
| core/dialogue.js | Remembers a pending question (choose 1, 2, 3; yes or no) |
| core/session.js | Keeps saved details unlocked for a short time, then locks |
| core/help.js | The help message |

## skills: one file per kind of task
| File | Purpose |
|---|---|
| skills/browsing.js | Back, forward, scroll, tabs, zoom, video controls, close pop-up |
| skills/reading.js | Page summary, read more, headings |
| skills/clicking.js | Numbers, clicking, confirmation before risky buttons |
| skills/websites.js | Opening websites, web search, site search, YouTube |
| skills/finding.js | "Take me to the page that does ..." |
| skills/boxes.js | Undo, tick, clear, go to a box, reset or submit the form, find the file box |
| skills/forms.js | Guided form filling and typing |
| skills/private-fill.js | Filling saved personal and bank details, and lock |
| skills/login.js | Saved or dictated log ins |
| skills/codes.js | One-time codes: spoken, or from an open Gmail or Google Messages tab |
| skills/tabs-by-name.js | Closes or switches to any open website by name |
| skills/talking.js | Stop, rest, wake, help, repeat, yes, no, speed |

## browser: controls Chrome
| File | Purpose |
|---|---|
| browser/tabs.js | Finds the current tab and waits for pages to load |
| browser/pdf.js | Gets the words out of a PDF |
| browser/page.js | Sends requests to the scripts inside a web page |

## page: runs inside the website
| File | Purpose |
|---|---|
| page/dom.js | Basic tools: what is visible, what a field is called |
| page/covered.js | Checks that a press would really reach a button |
| page/elements.js | Lists buttons, links, fields and headings; number labels |
| page/dates.js | Writes a date the way a box wants it, or picks it in the site's calendar |
| page/inbox.js | Reads the newest messages in Gmail or Google Messages, only when a code is asked for |
| page/search.js | Finds the search box, search results and videos |
| page/reading.js | Picks the main text for a summary |
| page/actions.js | Clicks, types, ticks, scrolls, closes pop-ups |
| page/router.js | Receives a request and calls the function above that handles it |

## details and data: what VERBA knows
| File | Purpose |
|---|---|
| details/schema.js | What can be saved, and what is never stored (OTP, CVV, PIN) |
| details/codes.js | Tells one-time code boxes from PINs and CVVs; finds the code in a message |
| details/field-matching.js | Matches saved details to a form's boxes; masks numbers |
| details/login-fields.js | Finds log in boxes; turns "name at gmail dot com" into an address |
| details/questions.js | Turns a form into spoken questions |
| data/sites.js | Small list of well-known sites, and which addresses count as verified |

## vault: secure storage
| File | Purpose |
|---|---|
| vault/crypto.js | Encryption and decryption |
| vault/store.js | Saves and opens the encrypted details |
| vault/passkey.js | Unlock by device PIN, face or fingerprint |
| vault/voice-unlock.js | Unlock by speaking a passphrase; three wrong tries block it |
| vault/voice-box.js | The separate locked box holding only name and address |

## vendor
| File | Purpose |
|---|---|
| vendor/pdfjs/ | Mozilla's pdf.js (Apache 2.0), used to read PDFs on this computer. Not our code |

## tests
| File | Purpose |
|---|---|
| tests/unit.test.mjs | Checks the logic on its own |
| tests/codes.test.mjs | Checks one-time codes, dates and times |
| tests/e2e.py | Runs the extension in a real browser against the practice pages |
| tests/p3.py | Filling checks: kinds of boxes, forms in steps, boxes drawn by the site, saved details, dates, one-time codes, a practice payment |
| tests/pages/ | Practice web pages |
