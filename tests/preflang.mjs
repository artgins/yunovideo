/***********************************************************************
 *          preflang.mjs
 *
 *      A change of language tells the shell ONCE.
 *
 *      gobj-ui's contract (README, "Preferences"): the app's
 *      set_language() only switches the language, and the Preferences
 *      page tells the shell after it (yui_pref_apply). Up to 1.0.52 the
 *      set_language of this app sent EV_SET_LOCALE, whose action told
 *      the shell too: the shell published EV_LANGUAGE_CHANGED twice, and
 *      every view drew itself twice. A change from the toolbar is told
 *      once, by the action.
 *
 *      What is counted is the shell's own publication, in the machine
 *      trace: the global `machine` level is put where the yuno keeps its
 *      trace levels before the page loads, as the developer sheet would.
 *
 *          Copyright (c) 2026, ArtGins.
 *          All Rights Reserved.
 ***********************************************************************/
import {launch, new_page, boot, route, report} from "./lib.mjs";

const browser = await launch();
const page = await new_page(browser, {
    viewport: {width: 1100, height: 800},
    init: () => {
        window.localStorage.setItem("persistent-attrs-C_YUNO^video_yuno",
            JSON.stringify({trace_levels: {"__global_trace__": ["machine"]}}));
    }
});

/*  The publish line of the shell: one per publication, whatever
    subscribes to it.  */
let told = 0;
page.on("console", (m) => {
    const s = m.text();
    if(s.indexOf("\u{1F51D}\u{1F51D}") >= 0 && s.indexOf("EV_LANGUAGE_CHANGED") >= 0 &&
            s.indexOf("C_YUI_SHELL^shell") >= 0) {
        told++;
    }
});

let bad = [];
const check = (label, ok) => {
    console.log(`${ok ? "ok " : ">>>"} ${label}`);
    if(!ok) { bad.push(label); }
};

await boot(page);

/*  The name of a button of the scan bar, which hangs outside the
    shell's container: the shell's translator walks document.body, so it
    changes language with the rest when only the page tells the shell.  */
const stop_name = () => page.getAttribute(".VID_SCAN_STOP", "aria-label");

/*  1. From the Preferences page.  */
await route(page, "#/preferences", 800);
const name_es = await stop_name();
told = 0;
await page.click('.PREF_SEGMENT_ITEM[lang="fr"]');
await page.waitForTimeout(700);
const lang_fr = await page.evaluate(() => document.documentElement.getAttribute("lang"));
const name_fr = await stop_name();
check(`Preferences -> French: lang=${lang_fr}`, lang_fr === "fr");
check(`Preferences -> French: the shell publishes it once (${told})`, told === 1);
check(`Preferences -> French: the scan bar changes language (${name_es} -> ${name_fr})`,
      !!name_fr && name_fr !== name_es);

/*  2. From the toolbar.  */
told = 0;
await page.click('[data-toolbar-item-id="language"]');
await page.waitForTimeout(400);
await page.click('[data-dropdown-item-id="lang-es"]');
await page.waitForTimeout(700);
const lang_es = await page.evaluate(() => document.documentElement.getAttribute("lang"));
check(`toolbar -> Spanish: lang=${lang_es}`, lang_es === "es");
check(`toolbar -> Spanish: the shell publishes it once (${told})`, told === 1);

const errors = report(page);
await browser.close();
console.log(bad.length || errors ? `>>> ${bad.length} failures, ${errors} errors`
                                 : "a change of language is published once");
process.exit(bad.length || errors ? 1 : 0);
