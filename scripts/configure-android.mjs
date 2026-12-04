import { readFileSync, writeFileSync } from "node:fs";

const manifest = "android/app/src/main/AndroidManifest.xml";
const source = readFileSync(manifest, "utf8");
if (!source.includes('android:scheme="br.senai.panicourbano"')) {
  const filter = [
    '<intent-filter>',
    '<action android:name="android.intent.action.VIEW" />',
    '<category android:name="android.intent.category.DEFAULT" />',
    '<category android:name="android.intent.category.BROWSABLE" />',
    '<data android:scheme="br.senai.panicourbano" android:host="auth" android:path="/conta" />',
    '</intent-filter>',
  ].join("\n            ");
  writeFileSync(manifest, source.replace('android:allowBackup="true"', 'android:allowBackup="false"').replace("</activity>", filter + "\n        </activity>")
    .replace("</manifest>", [
      '<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />',
      '<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />',
      '</manifest>',
    ].join("\n    ")));
}
