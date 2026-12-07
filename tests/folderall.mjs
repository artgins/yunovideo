/***********************************************************************
 *          folderall.mjs
 *
 *      The folder the library stands in has "play all" and "add all
 *      to the queue", as its subfolders do. Without them a folder of
 *      loose videos went onto the deck one press per video.
 *
 *      On an empty deck: inside "clips", Add all puts the three clips
 *      on it, in the order the folder reads. Back at the top folder,
 *      Add all brings the rest of the source and none of the clips a
 *      second time. Play all, from "clips", plays the clips as the
 *      temporary list and leaves the deck alone.
 *
 *          Copyright (c) 2026, ArtGins.
 *          All Rights Reserved.
 ***********************************************************************/
import {ensure_fixtures} from "./fixtures.mjs";
import {OUT, launch, new_page, boot, route, add_source, report} from "./lib.mjs";

const FIX = ensure_fixtures();
let failures = 0;
function check(ok, what)
{
    console.log((ok ? "ok    " : "FAIL  ") + what);
    failures += ok ? 0 : 1;
}

const browser = await launch();
const page = await new_page(browser, {locale: "en-US"});
await boot(page);
await add_source(page, [FIX.root], 1, 2500);

const queue = async () => {
    await route(page, "#/player", 600);
    return page.locator(".VID_QROW .VID_NAME").allTextContents();
};
const to_folders = async () => {
    await route(page, "#/library", 700);
    await page.click('.VID_CHIP[data-view="folders"]');
    await page.waitForTimeout(300);
};

check((await queue()).length === 0, "adding the source left the deck empty");

/*  Inside "clips". */
await to_folders();
await page.locator(".C_VID_LIBRARY .VID_DIRROW", {hasText: "clips"}).locator(".VID_NAME").click();
await page.waitForTimeout(400);
const here = await page.locator(".VID_FOLDERHEAD .VID_CRUMB.is-here").textContent();
check(here.trim() === "clips", `the head stands in the folder: ${here}`);
const name = await page.getAttribute(".VID_ADDHERE", "aria-labelledby");
const said = await page.evaluate((ids) => ids.split(" ")
    .map((id) => document.getElementById(id).textContent).join(" "), name);
check(/add all/i.test(said) && /clips/.test(said), `the button says what it takes: "${said}"`);
const listed = await page.locator(".C_VID_LIBRARY .VID_ROW:not(.VID_DIRROW) .VID_NAME").allTextContents();
await page.screenshot({path: `${OUT}/folderall.png`});
await page.click(".VID_ADDHERE");
await page.waitForTimeout(600);
const q1 = await queue();
check(JSON.stringify(q1) === JSON.stringify(listed),
      `one press puts the folder on the deck, in its order: ${q1.join(", ")}`);

/*  The top folder: everything, the clips not twice. */
await to_folders();
await page.click(".VID_FOLDERHEAD .VID_CRUMB >> nth=0");
await page.waitForTimeout(400);
await page.click(".VID_ADDHERE");
await page.waitForTimeout(600);
const q2 = await queue();
const total = await page.evaluate(() => {
    const el = document.querySelector(".VID_LIBCOUNT");
    return Number((el.textContent.match(/\d+/) || ["-1"])[0]);
});
check(q2.length === total, `from the top, the whole source: ${q2.length} of ${total}`);
check(new Set(q2).size === q2.length, "and nothing twice");

/*  Play all: the temporary list, the deck untouched. */
await to_folders();
await page.locator(".C_VID_LIBRARY .VID_DIRROW", {hasText: "clips"}).locator(".VID_NAME").click();
await page.waitForTimeout(400);
await page.click(".VID_PLAYHERE");
await page.waitForTimeout(1500);
check(await page.locator(".VID_STRIP.is-on.is-temp").count() === 1, "Play all plays the folder as the temporary list");
const sub = await page.locator(".VID_STRIP_SUB").textContent();
/*  Of the whole folder. Its first clip is the fixture that does not
    decode (broken.mkv), so the player is already past it. */
check(new RegExp(` / ${listed.length}\\b`).test(sub), `the whole folder: "${sub}"`);
const q3 = await queue();
check(JSON.stringify(q3) === JSON.stringify(q2), "and the deck is as it was");

const errs = report(page);
await browser.close();
process.exit(failures || errs ? 1 : 0);
