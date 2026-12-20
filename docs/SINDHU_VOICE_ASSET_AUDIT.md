# Sindhu voice asset and runtime audit

Checked against `master` on 2026-12-20.

## Asset findings
- `android/app/src/main/assets/models/sindhu/dolphin/model.int8.onnx` is stored as a Git LFS object. The GitHub Contents API returns its 134-byte LFS pointer (OID `a3aa46c97f3f60f135ff949793cb05fabe7a0b3c484dc2e3cc699d354ee11b76`, expected object size 103,729,802 bytes), not the model bytes.
- `.github/workflows/android-apk.yml` currently checks out with `lfs: true`. Therefore CI is configured to download the actual model. This must still be verified in the runner before build; a source browser showing the pointer is not proof the APK contains the pointer.
- `tokens.txt` is a normal repository file.
- Speaker verification model is a normal large Git object in the tree.

## Voice path
1. Native module `SindhuVoiceModule` is registered by `SindhuVoicePackage` in `MainApplication.kt`.
2. JS starts native listening through `src/services/sindhu-voice.ts`.
3. Native service/ASR must emit `onTranscript`.
4. Home screen sends final transcript to `useSindhuAssistant.submitText`.
5. Hook sends the question to `askSindhu` and calls `speak(result.text)`.
6. TTS currently uses the installed Android/Expo speech voices; a high-quality Tamil female voice is not guaranteed by the current local TTS selection.

## Required automated asset gate
Before Gradle build:
- Assert model path exists.
- Assert model file size is greater than 100 MB (not the 134-byte LFS pointer).
- Assert model file begins with the expected ONNX protobuf content rather than `version https://git-lfs.github.com/spec/v1`.
- Fail early with a clear message if LFS did not download.

## Required runtime checks
- Instantiate `SindhuDolphinAsr` on Android and catch/report model-load failures.
- Confirm recognizer output for a short Tamil test utterance.
- Confirm final transcript is emitted exactly once.
- Confirm transcript is passed to assistant and assistant response is received.
- Confirm TTS completion/error callback and stop behavior.
- Check device voice inventory; do not promise natural female voice unless the selected installed/provider voice is confirmed.
