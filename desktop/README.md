# Chronos for Windows x64

Choose Tk for frame controls, depth, trades and the command line. Choose Tauri
for a table of final simulated fills, P&L and book hashes. Both use the same
comparison report. The measured L2 benchmark reconstructs aggregate depth.
It cannot reveal actual queue positions or historical fills.

## Run offline

Extract chronos-tauri-win-x64.zip into its own writable folder. Keep
chronos-desktop.exe and chronos-engine.exe together. The launcher has the
same filename in the separate Tk ZIP. Tauri needs the Microsoft Edge WebView2
Runtime and Windows Universal CRT. The Python runtime includes VCRUNTIME140.dll. The sidecar unpacks into
the user temp directory. Neither ZIP needs a system Python, Rust, a server
or an account. These are unsigned local builds.

1. Launch chronos-desktop.exe and select Run local replay with the CSV box
   empty. Expect 2,000 simulated events, native engine and three model rows.
2. For CSV, paste the absolute path without quotes. Use a UTF-8 Chronos
   event log without a header in timestamp order. Use at most 8 MiB,
   100,000 events and order IDs up to 1,000,000. CSV overrides the seed.
3. A malformed row clears the previous table. Correct the file and retry,
   or clear the path to generate a sample. If the engine is missing,
   extract both executables again. There is no system Python fallback.

To create input, open PowerShell in the extracted Tk directory.

~~~powershell
.\chronos-desktop.exe generate --seed 7 --events 2000 --output "orders here.csv"
.\chronos-desktop.exe compare --engine reference --input "orders here.csv" --output reference.json
(Get-Item "orders here.csv").FullName
~~~

Open the same CSV in Tk. Use Home, Right, Space to play or pause, End and
First difference. Compare the final model rows with reference.json.
The Tauri table shows final summaries only.

## Build both archives

Use x64 Developer PowerShell for VS 2022 with C++ tools and Windows SDK,
CMake, CPython 3.11.9 x64 with Tk, stable Rust MSVC and Cargo. Run at the
repository root with the locked dependencies available. Initial downloads
need network access. Keep MSVC ahead of Git's Unix link.exe on PATH.
Build sequentially because CMake writes a shared native module.

~~~powershell
py -3.11 -m venv artifacts/pack20
$python = (Resolve-Path artifacts/pack20/Scripts/python.exe).Path
& $python -m pip install pybind11==3.0.1 pyinstaller==6.22.3
& $python scripts/build_portable.py
& $python scripts/check_portable.py
& $python desktop/sidecar/build_sidecar.py
cargo build --locked --release --features custom-protocol --manifest-path desktop/src-tauri/Cargo.toml
cargo test --locked --release --features custom-protocol --manifest-path desktop/src-tauri/Cargo.toml
& $python scripts/package_tauri.py
& $python scripts/check_tauri.py
~~~

Find both ZIPs in artifacts/release. The custom protocol embeds the local UI.
The packaging check compares the frozen binding with the Tk Release copy,
checks DLLs against the build interpreter, and includes LICENSE, Python
runtime notices and a Cargo inventory with available crate license files.
The last check leaves its extracted test folder in the user temp directory.
It compares the engine processes. Run the window steps above separately.
No installer, signature or redistribution review is implied.
