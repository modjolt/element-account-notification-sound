Element Web v1.12.38 with [one notification sound for the whole account](https://github.com/modjolt/element-account-notification-sound): Settings > Notifications > **Notification sound**. Choose an audio file and it plays for new messages in every room that has no sound of its own. **Use the default** removes it.

The sound is saved in your account's settings. Element Web and Element Desktop already read that setting, so once it is set here, your usual Element plays it too, without this build.

**Use it once, without hosting anything:**

1. Download `element-v1.12.38-account-notification-sound.tar.gz` and unpack it.
2. In the unpacked folder, run `python3 -m http.server 8080` and open http://localhost:8080.
3. Sign in (choose your homeserver on the sign-in page), open Settings > Notifications, and choose the sound.

Or host it in place of Element Web: it is packed the way Element packs its own release, with `config.sample.json`.

Unofficial, not made or endorsed by Element. Licensed like Element Web (AGPL-3.0-only or GPL-3.0-only); its complete source is Element's v1.12.38 commit plus the patch in this repository, and the workflow that built it is here too; the mod's own checks ran on this build before it was packed. Check the download with `SHA256SUMS.txt` or `gh attestation verify <file> -R modjolt/element-account-notification-sound`.
