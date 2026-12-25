# ehcrea.github.io

Root of the ehcrea GitHub Pages site. It introduces the calculators as a scroll story (a telescope is built in eleven workshops, one per calculator, and launched), lists them all, carries the Google Search Console verification tag and a `robots.txt` with the sitemaps of all calculators. The calculators themselves live in their own repositories.

- `index.html`: all text and links. The list under "All eleven tools" works without JavaScript.
- `assets/style.css`: layout and type.
- `assets/scene.js`: the illustrations and animation, drawn in code on two canvases. No libraries, no build step.
- `assets/fonts/`: Sofia Sans and Sofia Sans Extra Condensed (SIL Open Font License, see `OFL.txt`).

To add a calculator: add a caption (`.cap`), a stop in `.route` and a list row in `index.html`; add a drawing to `ROOMS`, a part to `telescope()` and an icon to `ICONS` in `scene.js`; add its sitemap to `robots.txt`. The story height in `style.css` (`12.1*78vh`) is the number of rooms plus 1.1.

## Languages

The page is in English (`index.html`), German (`de/`), Dutch (`nl/`) and Turkish (`tr/`).
Edit the English page and the translations in `tools/strings.js`, then run:

    node tools/build-pages.js

It stops if a text has no translation. Do not edit the files in `de/`, `nl/` and `tr/` by hand.
