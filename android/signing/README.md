# Public signing key

`public-signing.jks` (password `slipmon-public`, alias `slipmon`) signs the APK that GitHub Actions builds,
so each new APK installs over the old one. It is public on purpose: it only proves "built from this repo".
To sign with your own private key instead, add these repository secrets and the workflow uses them:
`ANDROID_KEYSTORE_B64` (base64 of your .jks), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
(Phones that installed an APK signed with the other key must uninstall first.)
