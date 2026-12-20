<!-- modjolt:generated start -->

# element-hq/element-web: One notification sound for the whole Element account: Settings >…

**Author not named**

A community mod. Not reviewed by ModJolt. Not endorsed by element-web.

One notification sound for the whole Element account: Settings > Notifications > Notification sound, choose an audio file, it plays for new messages in every room without its own sound and syncs to the user's other sessions; Use the default removes it (element-web#5891)

![Element Web, Settings > Notifications. Under the device switches, a new Notification sound section reads Sound for new messages: Default. A sound file is chosen, and the line changes to doorbell.wav](evidence/account-notification-sound.gif)

_Element Web, Settings > Notifications. Under the device switches, a new Notification sound section reads Sound for new messages: Default. A sound file is chosen, and the line changes to doorbell.wav (mod content `4ccb542d7aeb`, 2026-12-20)._

## Use

**1.** Once, in Claude Code:

```text
/plugin install modjolt --marketplace modjolt/modjolt
```

**2.** There is no link to paste. The request appears when the mod is published. Until then this copy is the mod.

To run it yourself: approve it in your own terminal, then `modjolt use`.

Nothing from the mod runs until you approve it in your own terminal. ModJolt is tested with Node.js 20, 22 and 24.

## Share

Nothing is sent until you approve a publish plan in your own terminal. The repository would be under your GitHub account. The description would not call it an official ModJolt mod.

## Where it runs, and what was checked

| | Application runtime | Check record |
|---|---|---|
| macOS | Native. The checks ran the app on the host. | Code: commit `61a61fea4fe4` (from tag `v1.12.38`), mod content `4ccb542d7aeb`. Environment: macOS 27.3 (Apple silicon), on the host. Checks: stock passed, other passed, choose passed, shown passed, reset passed, look passed. Date: 2026-12-20. ModJolt 0.4.0-rc.6. |
| Linux | Not recorded. | Not recorded. |

ModJolt has not reviewed this mod. The author's own verification is not assumed: ModJolt runs every check again on your machine when you import it. The checks ran with Node 24.22.3.

## What it does and does not do

It changes these files of element-hq/element-web at commit `61a61fea4fe4` (from tag `v1.12.38`):

- `apps/web/src/components/views/settings/Notifications.tsx`
- `apps/web/src/components/views/settings/notifications/NotificationSettings2.tsx`
- `apps/web/src/components/views/settings/notifications/NotificationSoundSettings.tsx`
- `apps/web/src/i18n/strings/en_EN.json`

| Check | What it shows | Command |
|---|---|---|
| `stock` | guard: passed with and without the mod | `node "$APEX_CHECKS/sound.mjs" stock` |
| `other` | guard: passed with and without the mod | `node "$APEX_CHECKS/sound.mjs" other` |
| `choose` | proof: failed without the mod, passed with it | `node "$APEX_CHECKS/sound.mjs" choose` |
| `shown` | proof: failed without the mod, passed with it | `node "$APEX_CHECKS/sound.mjs" shown` |
| `reset` | proof: failed without the mod, passed with it | `node "$APEX_CHECKS/sound.mjs" reset` |
| `look` | proof: failed without the mod, passed with it | `node "$APEX_CHECKS/sound.mjs" look` |

It does not touch your existing copies of element-web or their data: your agent fetches a fresh copy. Undo restores code, not data the app stored while the mod ran. A check proves the behaviour it tests, not that the code is safe.

**Safety.** Someone else's code. Its checks, dependency install and build then run in the operating system's sandbox and with no network (the dependency download alone reaches package registries, and runs no scripts; the dependencies' install scripts, the app's own lifecycle scripts such as `prepare`, and builds then run sandboxed without network). The app then runs with your own rights.

## Licence

- Upstream: [element-hq/element-web](https://github.com/element-hq/element-web), AGPL-3.0 and GPL-3.0; its licence files: [UPSTREAM-LICENSE-AGPL-3.0](UPSTREAM-LICENSE-AGPL-3.0) (`LICENSE-AGPL-3.0`), [UPSTREAM-LICENSE-COMMERCIAL](UPSTREAM-LICENSE-COMMERCIAL) (`LICENSE-COMMERCIAL`), [UPSTREAM-LICENSE-GPL-3.0](UPSTREAM-LICENSE-GPL-3.0) (`LICENSE-GPL-3.0`). The change follows the upstream licence.
- This repository's own files (checks, docs) are MIT ([LICENSE](LICENSE)), unless their creator says otherwise.
- Independent of the element-hq/element-web project. Licence notices stay if the credit below is removed.

<!-- modjolt:generated end -->

Made with [ModJolt](https://github.com/modjolt/modjolt). This line may be removed. The licence notice stays.
