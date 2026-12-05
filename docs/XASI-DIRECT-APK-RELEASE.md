# XASI v1.0.1 Direct APK Release

This branch prepares a signed direct-install APK release. The private signing key is deliberately not stored in the repository.

## Required GitHub Actions secrets

Before running **Actions → XASI Signed Direct APK Release → Run workflow**, configure these repository Actions secrets:

- `ANDROID_KEYSTORE_BASE64`: Base64-encoded contents of the private JKS/PKCS12 keystore.
- `ANDROID_KEYSTORE_PASSWORD`: keystore password.
- `ANDROID_KEY_ALIAS`: key alias.
- `ANDROID_KEY_PASSWORD`: private-key password.

Never commit the keystore, passwords, or base64 keystore data to Git. Keep a secure offline backup of the keystore and passwords. If this signing key is lost, future APKs cannot update installations signed with it.

## Required GitHub Actions repository variables

Configure these non-secret values under **Settings → Secrets and variables → Actions → Variables**:

- `EXPO_PUBLIC_API_BASE_URL`: deployed XASI API base URL (must use HTTPS).
- `EXPO_PUBLIC_OAUTH_PORTAL_URL`: OAuth portal base URL (must use HTTPS).
- `EXPO_PUBLIC_OAUTH_SERVER_URL`: OAuth/authentication server base URL (must use HTTPS).
- `EXPO_PUBLIC_APP_ID`: XASI application ID registered with the OAuth service.
- `EXPO_PUBLIC_OWNER_OPEN_ID` and `EXPO_PUBLIC_OWNER_NAME`: optional first-owner display/bootstrap values, if the project configuration requires them.

The release workflow intentionally stops if the API URL, OAuth portal URL, OAuth server URL, or app ID is missing. It does not publish an APK with a nonfunctional native backend URL.

## Create a signing key on a trusted computer

Use Java 17 or later's `keytool` to create a long-lived key. Choose a strong unique password and keep it private:

```bash
keytool -genkeypair -v -keystore xasi-release.jks -alias xasi-release -keyalg RSA -keysize 4096 -validity 10000
```

Convert the keystore to a single-line Base64 value:

- macOS/Linux: `base64 -w 0 xasi-release.jks` (on macOS, use `base64 < xasi-release.jks | tr -d '\n'`).
- Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("xasi-release.jks"))`.

Add the resulting value and the three passwords/alias as the four GitHub Actions secrets listed above. Do not paste secrets into chat, issues, commits, or workflow logs.

## Release procedure

1. Confirm the four Actions secrets are configured.
2. Open the repository's Actions tab.
3. Select **XASI Signed Direct APK Release**.
4. Choose branch `release/xasi-direct-apk-20261205` and run the workflow.
5. The workflow validates the public service variables, builds the release APK, verifies its signature and package metadata, calculates SHA-256, and publishes GitHub Release `xasi-v1.0.1`.

The release workflow is manual by design; it will stop before building if any required signing secret is missing.

## Compatibility note

The Android application ID remains `com.sindhuassistantv1.sindhuassistant` intentionally. Changing it would make Android treat XASI as a different app instead of an update to the already installed app.
