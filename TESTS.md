# VERBA test script (version 0.11)

**Next session:** first section J (retest of what failed), then E to I, which have not been run yet.
A to D were run once on 27 December (C7 still open).

About 40 minutes. Do A first. The rest can be done in any order.
**Use made-up details only.** Never type a real password, account, Aadhaar or PAN.

For each test, mark Pass or Fail. For a Fail, note: what you said, what appeared as your words in VERBA's window, what VERBA answered, and the website. The second item shows whether it misheard or misunderstood.

To use the practice pages, run this in the project folder and keep it running:
`python -m http.server 8000 -d tests/pages`

## A. Setup
| # | Do | Expected |
|---|---|---|
| A1 | Remove the old VERBA in chrome://extensions only if you do not need its saved test data. Otherwise press Reload on it after replacing the folder. Load `extension` | No errors; VERBA window opens |
| A2 | Press "Set up offline speech" | "Offline speech is ready" (note it if not) |
| A3 | Turn Wi-Fi off, say "help" | It still understands you |
| A4 | Close Chrome, open it again, say "help" without clicking | VERBA is already listening |

## B. Voice control
| # | Say / do | Expected |
|---|---|---|
| B1 | "help", and stay silent while it talks | It does not react to its own voice |
| B2 | "help", then "stop" halfway | Speech stops |
| B3 | "help", then "Verba, scroll down" while it talks | Stops talking and scrolls |
| B4 | "stop listening", then "scroll down" | Nothing happens |
| B5 | "start listening" | It answers |
| B6 | Repeat B1 to B3 with headphones | Note any difference |
| B7 | Repeat B1 to B5 with a fan or TV on, and with another person speaking | Note wrong actions |

## C. Finding websites and pages
| # | Say | Expected |
|---|---|---|
| C1 | "take me to the passport website" | Up to three choices, passportindia.gov.in first, marked verified |
| C2 | "one" | It opens |
| C3 | "take me to the passport website" again | Opens your earlier choice directly |
| C4 | "take me to the website of my college" (say its real name) | Sensible choices |
| C5 | On the Income Tax site: "take me to the page that does tax filing" | Matching links are read out |
| C6 | "go to the tax filling page" | Same as C5 |
| C7 | On any government site, ask for a page two clicks deep | Note whether it finds it |

## D. Reading
| # | Say | Expected |
|---|---|---|
| D1 | On Pinterest, logged out: "tell me the summary of this page" | Describes what is visible (explore, search, log in, sign up) |
| D2 | On a news article: "what is on this page", then "read more" | Article text, not menus or adverts |
| D3 | "read headings" | Headings |

## E. Searching and clicking
| # | Say | Expected |
|---|---|---|
| E1 | "in Pinterest go and search for oranges" | Pinterest results, not a web search |
| E2 | On Flipkart or Amazon: "search for steel bottle" | Results on that site |
| E3 | "search YouTube for old Hindi songs" | Video titles read correctly |
| E4 | "play the first video", "stop the video" | Plays, pauses |
| E5 | "find the search bar", then "search for trains" | Goes to the search box, then searches |
| E6 | "show numbers", "click 3", "hide numbers" | Item 3 is pressed |
| E7 | Say the exact words on a button | That button is pressed |
| E8 | Open http://localhost:8000/popup.html. "close the pop-up" | Box closes; "Accept all" is not pressed |
| E9 | "scroll down", then "click Explore" | Panel scrolls; "explored" appears |
| E10 | On three sites of your own choice, try to finish one small task by voice only | Write down where you got stuck. This is the most useful test |

## F. Forms (http://localhost:8000/form.html)
| # | Say | Expected |
|---|---|---|
| F1 | "what does this form ask" | Lists the fields |
| F2 | "help me fill this form" | Asks the first question |
| F3 | Answer "Asha Rao", then "yes" | Name is filled |
| F4 | Try "skip", "previous", "repeat" | Each works |
| F5 | At OTP, say six digits, then "yes" | Reads them back, fills them after the yes, and the screen shows "(code)" |
| F5a | On a page with an amount near the OTP | Names the amount and needs "confirm payment" |
| F5b | At a UPI PIN or CVV box | Refuses to take it by voice |
| F5c | With Gmail open and signed in in another tab: "get the code from Gmail" | Names the sender, reads the code, asks before filling |
| F6 | "type Pune into city" (after "stop") | City is filled |
| F7 | "click submit application" | Asks you to confirm first |

## G. Saved details
| # | Do / say | Expected |
|---|---|---|
| G1 | "My saved details": create a passphrase (or unlock your old one) | Old data is still there |
| G2 | Enter your details slowly, switching between sections | Nothing you typed is lost |
| G3 | Save two bank accounts named HDFC and SBI, made-up numbers | Both listed, can edit and delete |
| G4 | On form.html: "fill using account details of HDFC" | Asks to unlock, then "approve this site" |
| G5 | "approve this site" | Fills name, account, IFSC. Not OTP. Nothing submitted |
| G6 | "lock", then repeat G4 | Asks to unlock again |
| G7 | Save a made-up log in for pinterest.com. There say "log me in" | Asks first, then fills. Do not press log in |
| G8 | On another site, "log me in" | Says it has no log in for that site |

## H. Device unlock (Windows 11 updated since February 2026 with Chrome 147 or newer, or Touch ID)
A device PIN is enough; no camera or fingerprint reader is needed. Skip this section if your computer is older.
| # | Do | Expected |
|---|---|---|
| H1 | Saved details, unlock with passphrase, "Turn on device unlock" | "On". If it fails, copy the message and note your computer and Chrome version |
| H2 | Close that page, open it, "Unlock with device PIN, face or fingerprint" | Opens without typing |
| H3 | In the VERBA window say "lock", then "fill my personal details" | The PIN, face or finger prompt appears by itself |
| H4 | Cancel the prompt | Passphrase box still works |

## I. Speak to unlock (switch off "online speech")
Use a made-up phrase of four or more everyday words.
| # | Do / say | Expected |
|---|---|---|
| I1 | Saved details, "Speak to unlock": type the phrase and turn it on | "Spoken unlock is on" |
| I2 | On a form with name and address: "lock", "fill my personal details" | Asks for the spoken passphrase |
| I3 | Say the phrase in one go | Accepted; the log shows "(passphrase)", not your words |
| I4 | Repeat I2 and I3 ten times | Count how often it is accepted the first time |
| I5 | Check the form | Only name and address are filled, never Aadhaar or PAN |
| I6 | "fill using account details of HDFC" | Asks for PIN or typed passphrase |
| I7 | Say a wrong phrase three times | Blocked until you unlock by typing or PIN |

## J. Retest of the first round (reload the extension first)
| # | Do / say | Expected |
|---|---|---|
| J1 | "help", then say "stop" while it talks, five times, without headphones | Count how often it stops |
| J2 | If it does not hear you at all, untick "Remove the computer's own sound" and repeat J1 | Note which setting works better |
| J3 | With options listed, say just "one" or "two" | The option is chosen |
| J4 | Turn Wi-Fi off, then on | Red banner appears and goes, and VERBA says so |
| J5 | hindustantimes.com: "what is on this page", "read more" | An answer within about 10 seconds |
| J6 | On a YouTube video: "stop video", "play video", "mute", "volume up", "full screen", "exit full screen" | Each works |
| J7 | During a YouTube advert: "skip ad" | Skips once the button shows |
| J8 | "close the pop-up", "close number 5", "close youtube" | Closes the panel; asks before closing the tab |
| J9 | Income Tax site: "take me to the page that does tax filing" | Pages about filing, not PDF charters |
| J10 | Open any PDF: "what is on this page", "read the instructions", "read more" | Reads the document |
| J11 | With a long list of options, say "scroll the chat up" | The list stays visible and the chat scrolls |
| J12 | "find website Hindustan Times", "forget youtube", "nice memory" | Each is understood |

**C7 explained:** pick a page you can only reach by pressing two links, one after the other. From the home page, ask for it by what it does, and note whether VERBA finds it.
| J13 | With options listed: "more options", "none of these", "previous options" | Three at a time, numbered 1 to 3 |
| J14 | Open several sites, then "close hindustan times", "switch to youtube" (try any site) | The right tab; asks before closing |
| J15 | Press "Set up smarter understanding" | Note what the line under the buttons says |
| J16 | If it is on: say ten requests in your own words, not from this list | Note which were understood. "I took that as: ..." shows what it did |
| J17 | On a site with a full-screen pop-up or cookie wall, say the name of a button behind it | VERBA says something is covering it and does not press it. Note any button it wrongly calls covered |

## K. Retest of the second round
| # | Do / say | Expected |
|---|---|---|
| K1 | With options listed, mumble something unrelated | "I am still waiting"; the list stays |
| K2 | "open one", "option three", or part of a title | That choice opens |
| K3 | "uh", "something slower" | Nothing changes |
| K4 | "switch to tab 2", "next tab", "close tab 3" | Counted from the left |
| K5 | "scroll the chat up" three times | Goes further up each time |
| K6 | "show numbers", pick a drop-down, then "option two" | The entry is chosen |
| K7 | A form with some boxes filled: "help me fill this form", "go to" a box name | Starts at an empty box; jumps where you say |
| K8 | During the questions: "use my saved details" | Fills from the vault |
| K9 | Give a date of birth as "26 September 2005" | Reads it back as a date |
| K10 | A long PDF: "what is on this page" | A short summary in plain sentences |
| K11 | Praise or greet VERBA in your own words | A friendly reply, no action |
| K12 | Interrupt with "stop", with headphones and without | Note how often each works |

## L. Commands brought back from the October version (http://localhost:8000/extras.html)
| # | Do / say | Expected |
|---|---|---|
| L1 | "type Asha into full name" | The box is filled and gets a green line |
| L2 | "undo" | The box is empty again and the line is gone |
| L3 | "tick I agree to the terms", "untick newsletter" | Each box changes |
| L4 | "clear the city box", then "undo" | Emptied, then Kochi is back |
| L5 | "read the fees section" | Reads the fees and discounts, not the opening hours |
| L6 | "find opening on this page" | Reads the words around it |
| L7 | "upload my photo" | Takes you to the file box; you choose the file |
| L8 | "print this page", "bookmark this page", "zoom in", "reset zoom" | Each works |
| L9 | "submit the form" | Asks first |
| L10 | "reset the form" | Asks first, then empties it |
