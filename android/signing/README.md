# Public signing key

`public-signing.jks` (password `slipmon-public`, alias `slipmon`) signs the APK that GitHub Actions builds,
so each new APK installs over the old one. It is public on purpose: it only proves "built from this repo".
To sign with your own private key instead, add these repository secrets and the workflow uses them:
`ANDROID_KEYSTORE_B64` (base64 of your .jks), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
(Phones that installed an APK signed with the other key must uninstall first.)

## คีย์เซ็นแอปแบบสาธารณะ (ภาษาไทย)

`public-signing.jks` (รหัส `slipmon-public`, alias `slipmon`) ใช้เซ็น APK ที่ GitHub Actions สร้าง เพื่อให้ APK เวอร์ชันใหม่ติดตั้งทับของเดิมได้
ตั้งใจเปิดเผย เพราะใช้ยืนยันแค่ว่า "สร้างจาก repo นี้" ถ้าอยากใช้คีย์ส่วนตัว ให้เพิ่ม repository secrets 4 ตัวข้างบน workflow จะใช้คีย์นั้นแทน
(มือถือที่ติดตั้ง APK ที่เซ็นด้วยอีกคีย์ไว้ ต้องถอนการติดตั้งก่อน)
