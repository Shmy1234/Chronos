# Chronos Desktop (Tauri)

Replaces the legacy Tk desktop app with a Tauri v2 shell that runs the real Chronos Python/C++20 engine locally as a PyInstaller sidecar and supports device-code sign-in and one-click Push to Library.

## Build the PyInstaller sidecar

```powershell
python desktop/sidecar/build_sidecar.py
```

## Build or test the Tauri app

```powershell
cd desktop/src-tauri
cargo test
cargo tauri build
```

## Windows SmartScreen

v0.2.0 installers are unsigned. On Windows, choose More info then Run anyway after checking the release SHA-256 hash.
