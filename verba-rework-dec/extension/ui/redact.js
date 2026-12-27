// Passwords and codes are never shown in the on-screen transcript.
export const redact = t => t.replace(/\b(password|pass word|passcode|otp|cvv|(?:upi |atm )?pin(?! ?code))\b.*$/i, '$1 ••••');
