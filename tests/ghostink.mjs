/***********************************************************************
 *          ghostink.mjs
 *
 *      The ink of a ghost button (Delete on a saved list), in all seven
 *      palettes and both schemes, against what it really sits on: at
 *      least 4.5:1.
 *
 *      What goes red here: Bulma paints a ghost button and a link with
 *      --bulma-link-text, which takes the palette's hue at Bulma's own
 *      lightness (--bulma-link-on-scheme-l). Until 1.0.60 nothing set
 *      that lightness, and on light every palette gave a pastel Delete
 *      on white: 1.5:1 to 3.7:1. The dark scheme was fine, so a test
 *      that looks only at dark would never have seen it.
 *
 *      The background is composited from the button up, because the
 *      card is drawn in a translucent colour in some schemes, and a
 *      ratio taken against an rgba as if it were opaque is fiction.
 *
 *      Driven through the app's own palette menu and theme toggle,
 *      see set_theme/set_palette in lib.mjs for why that matters.
 *
 *          Copyright (c) 2026, ArtGins.
 *          All Rights Reserved.
 ***********************************************************************/
import {ensure_fixtures} from "./fixtures.mjs";
import {launch, new_page, boot, route, add_source, cue_source, contrast,
        set_theme, set_palette, report} from "./lib.mjs";

const PALETTES = [
    ["auto", "Según la imagen"],
    ["gold", "Oro"],
    ["ice",  "Hielo"],
    ["rose", "Rosa"],
    ["leaf", "Hoja"],
    ["aurora", "Aurora"],
    ["dusk", "Atardecer"]
];

const FIX = ensure_fixtures();
const browser = await launch();
const page = await new_page(browser, {viewport: {width: 1000, height: 900}});

await boot(page);
await add_source(page, [FIX.root], 1, 2500);
await cue_source(page);
await route(page, "#/player", 800);
await page.click(".VID_QSAVE");
await page.fill(".VID_SAVENAME", "Ink");
await page.click(".VID_SAVE_YES");
await page.waitForTimeout(700);
await route(page, "#/lists", 800);

console.log("palette  scheme    ink                background         contrast");
let bad = 0;

for(const [pal, label] of PALETTES) {
    for(const theme of ["light", "dark"]) {
        await set_theme(page, theme);
        await set_palette(page, label);

        const r = await page.evaluate(() => {
            const $b = document.querySelector(".VID_DELLIST");
            if(!$b) {
                return null;
            }
            const parse = (c) => {
                const v = c.match(/[\d.]+/g).map(Number);
                return {r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1};
            };
            let layers = [];
            for(let $e = $b; $e; $e = $e.parentElement) {
                const c = parse(getComputedStyle($e).backgroundColor);
                if(c.a > 0) {
                    layers.push(c);
                    if(c.a >= 1) {
                        break;
                    }
                }
            }
            if(!layers.length || layers[layers.length - 1].a < 1) {
                layers.push({r: 255, g: 255, b: 255, a: 1});
            }
            let bg = layers.pop();
            while(layers.length) {
                const c = layers.pop();
                bg = {r: c.r * c.a + bg.r * (1 - c.a),
                      g: c.g * c.a + bg.g * (1 - c.a),
                      b: c.b * c.a + bg.b * (1 - c.a)};
            }
            return {
                ink: getComputedStyle($b).color,
                bg:  `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`
            };
        });
        if(!r) {
            console.log(`${pal} ${theme}: no Delete button`);
            bad++;
            continue;
        }
        const c = contrast(r.ink, r.bg);
        const ok = c >= 4.5;
        if(!ok) {
            bad++;
        }
        console.log(`${pal.padEnd(8)} ${theme.padEnd(9)} ${r.ink.padEnd(18)} ${r.bg.padEnd(18)} ` +
                    `${c.toFixed(2)}  ${ok ? "ok" : ">>>"}`);
    }
}

console.log(bad ? `>>> ${bad} cases` : "Delete reads in all 14 combinations");
const errs = report(page);
await browser.close();
process.exit(bad + errs ? 1 : 0);
