// Drives the built Element in headless Chrome against a tiny stand-in homeserver (fakehs.mjs), signed in
// through Element's own login page, with one room where "Bob" sends messages.
//
//   node sound.mjs stock     with no sound chosen, a new message plays Element's own sound  (guard)
//   node sound.mjs other     a sound already saved in the account (as another session would) is played for a
//                            new message, by any Element: the part this mod does not change  (guard)
//   node sound.mjs choose    Settings > Notifications > Notification sound: choosing a file uploads it, saves it
//                            in the account settings, shows its name, and the next message plays that file  (proof)
//   node sound.mjs shown     a sound saved by another session is shown there by name  (proof)
//   node sound.mjs reset     "Use the default" removes it, and the next message plays Element's own sound  (proof)
//   node sound.mjs look      the section shows only its own buttons: the browser's file input is hidden, "Use the
//                            default" is disabled while the default is in use, and "Choose a sound" opens the chooser
//
// Needs the app built into $APEX_BUILD/app (the build command does that) and Google Chrome or Chromium
// (set CHROME to its path if it is somewhere unusual). Everything stays on 127.0.0.1.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { startFakeHomeserver } from "./fakehs.mjs";

const mode = process.argv[2];
const MODES = ["stock", "other", "choose", "shown", "reset", "look"];
if (!MODES.includes(mode)) {
  console.error("usage: node sound.mjs " + MODES.join("|"));
  process.exit(2);
}
const ROOT = path.join(process.env.APEX_BUILD || "", "app");
if (!fs.existsSync(path.join(ROOT, "index.html"))) {
  console.error(`no built app at ${ROOT} (run the build first)`);
  process.exit(2);
}
const HERE = path.dirname(fileURLToPath(import.meta.url));
// A build copied into an older one (cp -R into a folder that exists) leaves a nested webapp/ and the old
// app in place; checks against that would test the old code.
if (fs.existsSync(path.join(ROOT, "webapp"))) {
  console.error(`the build at ${ROOT} holds a nested webapp/ folder: it was copied into an older build. Rebuild into an empty folder.`);
  process.exit(2);
}

// A short tone as a WAV file, made here so the check needs no files from elsewhere.
const wav = (() => {
  const rate = 8000, n = 2400, data = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) data.writeInt16LE(Math.round(Math.sin((i / rate) * 2 * Math.PI * 660) * 8000 * (1 - i / n)), i * 2);
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
})();

const SAVED = { name: "doorbell.wav", type: "audio/wav", size: wav.length, url: "mxc://localhost/sound1" };
const hs = await startFakeHomeserver({
  appDir: ROOT,
  accountData: mode === "other" || mode === "shown" || mode === "reset" ? { "im.vector.web.settings": { notificationSound: SAVED } } : {},
});
if (mode === "other" || mode === "shown" || mode === "reset") hs.state.media.set("sound1", { type: "audio/wav", body: wav });

const findChrome = () => {
  const candidates = [
    process.env.CHROME,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  const found = candidates.find((c) => fs.existsSync(c));
  if (!found) {
    console.error("no Chrome/Chromium found; set CHROME");
    process.exit(2);
  }
  return found;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (msg) => {
  console.error(`FAIL: ${msg}`);
  cleanup();
  process.exit(1);
};

// ---- headless Chrome over the DevTools protocol ----------------------------------------
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "sound-chrome-"));
const chrome = spawn(
  findChrome(),
  [
    // --no-sandbox: the check already runs inside the operating-system sandbox, and Chrome
    // cannot start its own sandbox nested inside that one
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-crash-reporter",
    "--disable-breakpad", "--no-first-run", "--no-default-browser-check",
    "--disable-extensions", "--disable-background-networking", "--disable-sync",
    "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1280,860",
    `--user-data-dir=${profile}`, "--remote-debugging-port=0", "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);
let chromeErr = "";
chrome.stderr.on("data", (d) => (chromeErr += d));
function cleanup() {
  done = true;
  try { chrome.kill("SIGKILL"); } catch {}
  try { hs.close(); } catch {}
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
}
process.on("exit", cleanup);
setTimeout(() => fail("timed out"), 280_000);
chrome.on("exit", (code, sig) => {
  if (!done) fail(`Chrome stopped (${code ?? sig}): ${chromeErr.slice(-800)}`);
});
let done = false;

let port;
for (let i = 0; i < 300 && !port; i++) {
  const f = path.join(profile, "DevToolsActivePort");
  if (fs.existsSync(f)) port = fs.readFileSync(f, "utf8").split("\n")[0].trim() || undefined;
  if (!port) await sleep(100);
}
if (!port) fail(`Chrome did not start: ${chromeErr.slice(-500)}`);
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const page = targets.find((t) => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let nextId = 1;
const pending = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
  }
};
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`no answer from Chrome to ${method}`));
    }, 20_000);
    pending.set(id, {
      resolve: (v) => { clearTimeout(timer); resolve(v); },
      reject: (e) => { clearTimeout(timer); reject(e); },
    });
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
const waitFor = async (expr, what, ms = 60_000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { if (await evaluate(expr)) return; } catch {}
    await sleep(250);
  }
  fail(`waited ${ms / 1000}s for ${what}`);
};
const mouse = async (type, x, y, button = "left") =>
  send("Input.dispatchMouseEvent", { type, x, y, button, clickCount: 1 });


await send("Page.enable");
await send("Runtime.enable");
await send("DOM.enable");
// a headless window never has focus; menus close at once without it
await send("Emulation.setFocusEmulationEnabled", { enabled: true });
await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });

// a click on the element: pointer and mouse down, up, then click, sent to the element itself
// (DevTools mouse input does not reach this page in headless Chrome)
const clickAt = async (find, what) => {
  await waitFor(`!!(${find})`, what, 30_000);
  await evaluate(`(() => {
    const el = ${find};
    el.scrollIntoView({ block: "center" });
    const r = el.getBoundingClientRect();
    const o = { bubbles: true, cancelable: true, composed: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, button: 0, pointerType: "mouse", isPrimary: true };
    el.dispatchEvent(new PointerEvent("pointerdown", { ...o, buttons: 1 }));
    el.dispatchEvent(new MouseEvent("mousedown", { ...o, buttons: 1 }));
    el.focus?.();
    el.dispatchEvent(new PointerEvent("pointerup", o));
    el.dispatchEvent(new MouseEvent("mouseup", o));
    el.dispatchEvent(new MouseEvent("click", o));
  })()`);
};
const click = (selector, what) => clickAt(`document.querySelector(${JSON.stringify(selector)})`, what);
const clickText = (selector, text, what) =>
  clickAt(`[...document.querySelectorAll(${JSON.stringify(selector)})].find((e) => e.textContent.trim() === ${JSON.stringify(text)})`, what);
const type = async (selector, text) => {
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
  await send("Input.insertText", { text });
};
const shot = async (file) => {
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(file, Buffer.from(data, "base64"));
};

// sign in on Element's own login page
await send("Page.navigate", { url: hs.url + "/#/login" });
await waitFor(`!!document.querySelector("#mx_LoginForm_username")`, "the login form", 90_000);
await type("#mx_LoginForm_username", "alice");
await type("#mx_LoginForm_password", "password");
await evaluate(`document.querySelector(".mx_Login_submit").click()`);
await waitFor(`!!document.querySelector(".mx_RoomList, .mx_LeftPanel")`, "the room list after signing in", 90_000);
await sleep(3000);
// put away what greets a new session ("Verify this device": Later, "Introducing Sections": Ok),
// so nothing covers the page; they appear a moment after the room list
let quiet = 0;
for (let i = 0; i < 20 && quiet < 3; i++) {
  await sleep(700);
  const closed = await evaluate(`(() => {
    const b = [...document.querySelectorAll("button")].find((b) => ["Later", "Ok", "OK", "Dismiss"].includes(b.textContent.trim()));
    if (b) { b.click(); return true; }
    const x = document.querySelector(".mx_Dialog [aria-label='Close dialog']");
    if (x) { x.click(); return true; }
    return false; })()`);
  quiet = closed ? 0 : quiet + 1;
}

const SOUND_FETCHES = () => hs.state.requests.filter((r) => /\/download\/localhost\/sound\d/.test(r));
const DEFAULT_FETCHES = () => hs.state.requests.filter((r) => /^APP \/media\/message\.(mp3|ogg)$/.test(r));
// Bob sends a message; return what Element fetched to play for it
const messageAndListen = async (text) => {
  const before = { sound: SOUND_FETCHES().length, def: DEFAULT_FETCHES().length };
  hs.deliverMessage(text);
  const end = Date.now() + 20_000;
  while (Date.now() < end) {
    const sound = SOUND_FETCHES().slice(before.sound), def = DEFAULT_FETCHES().slice(before.def);
    if (sound.length || def.length) { await sleep(800); return { sound: SOUND_FETCHES().slice(before.sound), def: DEFAULT_FETCHES().slice(before.def) }; }
    await sleep(200);
  }
  return { sound: [], def: [] };
};
const openNotificationSettings = async () => {
  // Quick settings (the gear at the bottom left) > All settings > Notifications
  await click(".mx_QuickSettingsButton", "the Quick settings button");
  await sleep(600);
  await clickText("button, [role=button], [role=menuitem]", "All settings", "All settings");
  await clickText("[role=tab], .mx_TabbedView_tabLabel", "Notifications", "the Notifications tab");
  await sleep(800);
};
const soundSection = `document.querySelector("#mx_NotificationSoundSettings")`;
const shownName = () => evaluate(`(${soundSection})?.querySelector("code")?.textContent ?? null`);


if (mode === "stock") {
  const r = await messageAndListen("Lunch at noon?");
  if (r.sound.length) fail("a custom sound was fetched although none is chosen: " + r.sound.join(", "));
  if (!r.def.length) fail("no sound was fetched for the new message");
  console.log(`OK stock: with no sound chosen, a new message plays Element's own sound (${r.def[0].slice(4)})`);
  cleanup(); process.exit(0);
}

if (mode === "other") {
  const r = await messageAndListen("Lunch at noon?");
  if (!r.sound.length) fail("the sound saved in the account was not played; fetched: " + (r.def.join(", ") || "nothing"));
  if (r.def.length) fail("Element's own sound was fetched as well");
  console.log("OK other: a sound already saved in the account is played for a new message (" + r.sound[0] + ")");
  cleanup(); process.exit(0);
}

await openNotificationSettings();
await waitFor(`!!${soundSection}`, "the Notification sound section in Settings > Notifications", 15_000);

if (mode === "shown") {
  await waitFor(`(${soundSection}).querySelector("code")?.textContent === "doorbell.wav"`, "the saved sound's name", 10_000);
  console.log('OK shown: Settings > Notifications shows the sound saved by another session: "doorbell.wav"');
  cleanup(); process.exit(0);
}

if (mode === "choose") {
  if ((await shownName()) !== "Default") fail("before choosing, the section shows " + (await shownName()));
  const file = path.join(profile, "doorbell.wav");
  fs.writeFileSync(file, wav);
  const { root } = await send("DOM.getDocument", { depth: -1, pierce: true });
  const { nodeId } = await send("DOM.querySelector", { nodeId: root.nodeId, selector: ".mx_NotificationSoundSettings_upload" });
  await send("DOM.setFileInputFiles", { nodeId, files: [file] });
  await waitFor(`(${soundSection}).querySelector("code")?.textContent === "doorbell.wav"`, "the chosen sound's name", 20_000);
  const put = hs.state.puts.filter((p) => p.type === "im.vector.web.settings").pop();
  const saved = put?.content?.notificationSound;
  if (!saved || !/^mxc:\/\/localhost\/sound\d$/.test(saved.url) || saved.name !== "doorbell.wav") fail("the account settings did not get the sound: " + JSON.stringify(put));
  if (!hs.state.media.size) fail("the file was not uploaded");
  await click(".mx_Dialog [aria-label='Close dialog']", "the settings close button");
  await sleep(800);
  const r = await messageAndListen("Lunch at noon?");
  if (!r.sound.length) fail("the next message did not play the chosen sound; fetched: " + (r.def.join(", ") || "nothing"));
  if (r.def.length) fail("Element's own sound was fetched as well");
  console.log(`OK choose: the chosen file was uploaded, saved in the account settings (${saved.url}), shown by name, and the next message played it`);
  cleanup(); process.exit(0);
}

if (mode === "look") {
  const looks = await evaluate(`(() => {
    const sec = ${soundSection};
    const input = sec.querySelector("input[type=file]");
    const reset = sec.querySelector(".mx_NotificationSoundSettings_reset");
    return { inputShown: !!input && input.getClientRects().length > 0, resetDisabled: reset?.getAttribute("aria-disabled") === "true" };
  })()`);
  if (looks.inputShown) fail("the browser's own file input is shown next to the buttons");
  if (!looks.resetDisabled) fail("\"Use the default\" is not disabled although the default is in use");
  await send("Page.setInterceptFileChooserDialog", { enabled: true });
  let chooser = false;
  ws.addEventListener("message", (ev) => { if (JSON.parse(ev.data).method === "Page.fileChooserOpened") chooser = true; });
  // a browser opens a file chooser only from a user's gesture: this click counts as one
  await send("Runtime.evaluate", { expression: `document.querySelector(".mx_NotificationSoundSettings_choose").click()`, userGesture: true });
  const end = Date.now() + 5000;
  while (!chooser && Date.now() < end) await sleep(100);
  if (!chooser) fail("\"Choose a sound\" did not open the file chooser");
  console.log("OK look: the browser's file input is hidden, \"Use the default\" is disabled while the default is in use, and \"Choose a sound\" opens the file chooser");
  cleanup(); process.exit(0);
}

if (mode === "reset") {
  await waitFor(`(${soundSection}).querySelector("code")?.textContent === "doorbell.wav"`, "the saved sound's name", 10_000);
  await click(".mx_NotificationSoundSettings_reset", "Use the default");
  await waitFor(`(${soundSection}).querySelector("code")?.textContent === "Default"`, "Default to be shown", 15_000);
  const put = hs.state.puts.filter((p) => p.type === "im.vector.web.settings").pop();
  if (!put || put.content.notificationSound) fail("the account settings still have a sound: " + JSON.stringify(put));
  await click(".mx_Dialog [aria-label='Close dialog']", "the settings close button");
  await sleep(800);
  const r = await messageAndListen("Lunch at noon?");
  if (r.sound.length) fail("the removed sound was still played");
  if (!r.def.length) fail("no sound was fetched for the new message");
  console.log("OK reset: \"Use the default\" removed the sound from the account settings, and the next message played Element's own sound");
  cleanup(); process.exit(0);
}
