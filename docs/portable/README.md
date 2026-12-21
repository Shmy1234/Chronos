# Chronos for Windows x64

This is the Tk playback app. Keep the separate Tauri summary app in another directory.
Extract the entire ZIP to a writable folder. Open chronos-desktop and double-click
chronos-desktop.exe. Keep _internal beside the executable. A console window
stays open with the desktop. No separate Python installation is needed.

Start with Sample or use Open CSV. Tab and Shift+Tab move between controls.
Space activates a focused button or toggles playback outside buttons.
Left and Right step through frames. Home and End jump to the first and last
frames. First difference jumps to the first disagreement in fills, position
or P&L. Cancel discards a pending load. The worker may finish in the background.

Desktop replay holds events and sampled frames in memory. Use files up to 8 MiB with at most
100,000 events and order IDs up to 1,000,000. Use smaller samples on low-memory
systems. CLI compare also retains events and can require substantial RAM.

## PowerShell

Open PowerShell inside the extracted chronos-desktop folder. Try these commands
in a writable location. Output files with the same names may be replaced.

~~~powershell
.\chronos-desktop.exe --help
.\chronos-desktop.exe demo --engine native --events 100
.\chronos-desktop.exe generate --seed 7 --events 1000 --output orders.csv
.\chronos-desktop.exe compare --input orders.csv --output report.json
~~~

Open orders.csv in the desktop to inspect the simulation. Use Chronos event
logs, UTF-8 without a header, in timestamp order. Results are simulated.
See LICENSE and THIRD_PARTY_NOTICES.txt for redistribution terms.

If Open CSV fails, dismiss the error. The current replay stays available.
Correct the file or choose Sample. If the runtime folder is missing, extract
the whole archive again. No sign-in or network connection is needed.
The sample and CSV use simulated execution. Separately measured L2 depth
reconstruction cannot determine historical fills.
