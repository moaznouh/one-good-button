# One Good Button

One plain button. Every press adds one detail, until it feels expensive.

**[Try it](https://one-good-button.one-good-button.workers.dev)** (sound comes in on the tenth press)

![The finished button: deep green, softly lit, with the word Reserve](public/og.jpg)

## The ten details

| | Detail | What it adds |
|---|---|---|
| 1 | Space | Room around the word, with more at the sides than above |
| 2 | Letters | A better typeface, a little heavier and tighter |
| 3 | Colour | One deep green, with a word that is easy to read on it |
| 4 | Corners | Normal round corners, then smoothed |
| 5 | Light | A bright top edge and a darker bottom |
| 6 | Shadow | A tight shadow underneath and two soft ones further out |
| 7 | Hover | A soft light that follows your pointer |
| 8 | Press | It goes down when you press and comes back up |
| 9 | Answer | It says "Reserved", without changing size |
| 10 | Sound | A deep tap, then two notes |

The switches let you turn any detail off again and see what it was doing. Every mix works.

## How it's made

- Plain HTML, CSS and JavaScript. No packages, no build. Everything is in `public/`.
- Each detail is one class on the button. Registered CSS properties let the light, shadow and press animate separately.
- The sounds are made in the browser with Web Audio. There are no sound files.
- The smooth corners use `corner-shape`. Browsers without it keep normal round corners.
- Works with a keyboard, on phones and with reduced motion.

Run it: `python3 -m http.server 5322 --directory public`, then open http://localhost:5322

`scripts/` has the browser check and the script that films the page frame by frame. Both need Playwright, and the film needs ffmpeg.

Typeface: General Sans by Indian Type Foundry, loaded from Fontshare.
