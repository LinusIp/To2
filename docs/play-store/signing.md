# Signing, versions and the release build

**Only the owner does the key steps.** Agents never create, see, print or commit a key or a password. If a key or password is
ever pasted into a chat, an issue or a commit: treat it as leaked, make a new one, and replace the secret.
The repository is **public**, so a key in git would be readable by anyone.

## How it fits together

```
owner's PC: buddy-upload.jks (UPLOAD key, made once)          Google Play
        │  base64 + passwords → 4 GitHub secrets                    │
        ▼                                                           │
GitHub Actions "Android APK" (android.yml) ── Buddy-release.aab ──► owner uploads it in Play Console
   signs the AAB with the upload key                                 │  Play App Signing: Google checks the upload
                                                                     │  key, then re-signs with the APP SIGNING key
                                                                     ▼  it keeps for us → users' phones
```
- **Play App Signing** is required for AABs and is the default for new apps: Google holds the *app signing key*. We only hold
  an *upload key*. If the upload key is lost or leaked, the owner asks Play support to reset it (the app keeps updating). That
  is the safety net, but keep the backups anyway.
- Without the secrets CI still builds `Buddy-release.aab` **unsigned** (the build is checked; Play refuses that file).

## Owner steps (once, ~15 minutes)

1. **Make the upload key** on your own PC (needs Java's `keytool`; it ships with Android Studio or any JDK; a light
   command, not a build). Run it in a folder **outside the repository**, e.g. your user folder:
   ```powershell
   keytool -genkeypair -v -keystore "$HOME\buddy-upload.jks" -alias buddy-upload -keyalg RSA -keysize 2048 -validity 10000
   ```
   It asks for a password (type it, it is not shown) and a few name fields (your name / team / city / `UZ`). The keystore is
   PKCS12, so the key password is the same as the keystore password.
2. **Back it up**: copy `buddy-upload.jks` and the password into a password manager (or two offline places). Never into the repo,
   a chat or e-mail.
3. **Add the 4 GitHub secrets** (github.com/LinusIp/To2 → Settings → Secrets and variables → Actions, or with `gh`, which
   reads the value without showing it). In PowerShell, from your user folder:
   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\buddy-upload.jks")) | gh secret set ANDROID_KEYSTORE_BASE64 --repo LinusIp/To2
   ```
   ```powershell
   gh secret set KEYSTORE_PASSWORD --repo LinusIp/To2
   ```
   ```powershell
   gh secret set KEY_PASSWORD --repo LinusIp/To2
   ```
   ```powershell
   gh secret set KEY_ALIAS --repo LinusIp/To2 --body buddy-upload
   ```
   (`KEYSTORE_PASSWORD` and `KEY_PASSWORD` get the same password; `gh` prompts for each and hides the input.)
4. **Run the build**: GitHub → Actions → "Android APK" → *Run workflow* on `main`, or:
   ```powershell
   gh workflow run android.yml --ref main --repo LinusIp/To2
   ```
   The run summary says `AAB signed: true`; the "Check what was built" step prints the upload certificate's SHA-256.
   Download the artifact **Buddy-release.aab**.
5. **First upload** (Play Console → your app → Testing → Internal testing → Create release): Play offers
   *"Let Google manage and protect your app signing key"* → keep it (recommended). Upload `Buddy-release.aab`. The key that
   signed this first AAB becomes the registered upload key.
6. Later, for App Links (registration plan phase 3): Play Console → Test and release → App integrity → copy the **app signing
   key** SHA-256 into the site's `/.well-known/assetlinks.json`.

## Versions

| Field | Where it comes from | Rule |
|---|---|---|
| `applicationId` | `mobile/android/app/build.gradle` (`uz.to2.app`) | **Can never change after the first upload** (checklist step 0). |
| `versionCode` | CI: `github.run_number + 100` of the "Android APK" workflow (local builds: 1) | Must grow with every upload; Play refuses a code it has seen. Every CI run makes a new one; upload only the run you mean. Don't rename `android.yml` (a renamed workflow restarts its run numbers); if that ever happens, raise the `+ 100` offset above the last uploaded code. |
| `versionName` | `mobile/package.json` `"version"` | Semver shown to users. Bump by hand per store release: `1.0.0` first, `1.0.1` fixes, `1.1.0` new native features. |

The site itself updates without a store release (the app loads the live site). A new AAB is only needed for native
changes: Capacitor/SDK upgrades, icons, permissions, plugins (notifications, haptics), `production.json` URL, appId.

## Yearly chores
- Google raises the target API level every year (API 36 since 31 Aug 2026; expect API 37 around August 2027). Upgrade
  Capacitor (its major release each winter targets the new API) and rebuild before the deadline, or updates get blocked.
