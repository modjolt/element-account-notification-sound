# Element Web, with one notification sound for the whole account

<!-- modjolt:generated start -->
<img src="images/modjolt-mark.png" alt="ModJolt" width="160">

**Official [ModJolt](https://github.com/modjolt/modjolt) mod.** ModJolt: you describe the feature you want in an app, Claude Code builds it, and ModJolt keeps it working when the app updates. Not endorsed by Element or the Matrix.org Foundation.

![Element Web, Settings > Notifications. Under the device switches, a new Notification sound section reads Sound for new messages: Default. A sound file is chosen, and the line changes to doorbell.wav](images/account-notification-sound.gif)

In [Element Web](https://github.com/element-hq/element-web) **v1.12.38** a custom notification sound can only be set room by room. With this mod, Settings > Notifications has a **Notification sound** section: choose an audio file once and it plays for new messages in every room that has no sound of its own.

[144 people asked for this](https://github.com/element-hq/element-web/issues/5891), in a request open since 2017 (counted on 2026-12-20).

**Ready to use:** [download Element Web with this mod](https://github.com/modjolt/element-account-notification-sound/releases/latest), packed like Element's own release.

**Asked for in** [element-web #5891](https://github.com/element-hq/element-web/issues/5891).

## Install

**Runs on macOS.** Its checks need a browser, so they do not run on a Mac: ModJolt adds the mod and marks it NOT CHECKED ON THIS MAC. Not tried on Linux yet.

**1.** Once, in Claude Code:

```text
/plugin install modjolt --marketplace modjolt/modjolt
```

**2.** Paste:

```text
Give me element-hq/element-web with this exact mod: https://github.com/modjolt/element-account-notification-sound/tree/7a432b1f1bf69ccb6ab8318731c6aa74b5688982/account-notification-sound and nothing else. Use ModJolt from its Claude Code plugin; if ModJolt is not installed, stop and ask me to run /plugin install modjolt --marketplace modjolt/modjolt first. Use a fresh copy of the Element version the mod names. Show me what the mod changes and stop for my own approval before any third-party code runs. Then open the working app.
```

Nothing from the mod runs until you approve it in your own terminal. The link is pinned to commit `7a432b1f1bf69ccb6ab8318731c6aa74b5688982`.

## What it does and does not do

Settings > Notifications > **Notification sound**:

- **Choose a sound** uploads an audio file to your homeserver and saves it in your account settings. It plays for new messages in every room that has no sound of its own; a room's own sound still wins.
- **Use the default** removes it.
- The sound is stored where Element already looks for an account-wide sound, so an unmodified Element Web plays it too (one of the checks shows this). Set it once from this build and your usual Element Web uses it. Element Desktop runs the same web code.

**Limits.** Message notifications only, not the ringtone for calls. Tested against a stand-in homeserver in Chrome, not yet on a real homeserver.

**Use it once, without hosting anything.** Download the release, unpack it, run `python3 -m http.server 8080` in the folder, open http://localhost:8080, sign in (choose your homeserver on the sign-in page), and choose the sound.

**Tests.** The checks build Element Web and drive it in headless Chrome, signed in through Element's own login page to a small stand-in homeserver on 127.0.0.1, with one room where another user sends messages. They watch which sound file Element fetches to play for each new message. Without a sound, Element's own sound plays (a guard); a sound already saved in the account is played by Element as it is (a guard). With the mod: choosing a file uploads it, saves it in the account settings, shows its name, and the next message plays it; a sound saved by another session is shown by name; Use the default removes it and the next message plays Element's own sound; the browser's own file input stays hidden and the buttons work. Element's type check, oxlint and oxfmt pass.

**Create.** Ask Claude to extend this mod and keep these checks. That stays on your machine until you share it.

**Share.** A mod you publish is a community mod under your name. It is not an official ModJolt mod.

## Checks and the tested code

| | Application runtime | Check record |
|---|---|---|
| macOS | Native. Installed, built and the feature tried on a Mac, with ModJolt 0.4.0-rc.6. | Its checks need a browser and do not run on a Mac when you add the mod. They passed on the maintainers' Mac when the mod was saved, 2026-12-20. Code: element-web v1.12.38, mod tree `7a432b1f1bf69ccb6ab8318731c6aa74b5688982`. Evidence: `account-notification-sound/images/account-notification-sound.gif` in that tree. Checks: `choose`, `shown`, `reset`, `look`, `stock` and `other`. |
| Linux | The app can run on Linux. | Not recorded. |

Checked with Node.js 24. Node.js 24 and pnpm 12.25.1 (the install command puts pnpm inside .apex). The download at the top needs neither Node.js nor ModJolt: unpack it and serve the folder.

## Licence

Independent mod, not endorsed by Element or the Matrix.org Foundation; the code change follows Element's AGPL-3.0-only OR GPL-3.0-only licence ([UPSTREAM-LICENSE](account-notification-sound/UPSTREAM-LICENSE)); this repository's own files (checks, docs) are MIT ([LICENSE](LICENSE)).

Made with [ModJolt](https://github.com/modjolt/modjolt). Make the feature. Keep the change. Share the feature, not the fork.
<!-- modjolt:generated end -->
