param([int]$ProcessId, [string]$Folder)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$process = Get-Process -Id $ProcessId

function Find-Control([string]$Name, [switch]$Absent) {
    $watch = [Diagnostics.Stopwatch]::StartNew()
    do {
        Start-Sleep -Milliseconds 150
        $process.Refresh()
        if ($process.HasExited) { throw "Shell exited with $($process.ExitCode)" }
        if (!$process.MainWindowHandle) { continue }
        $root = [Windows.Automation.AutomationElement]::FromHandle($process.MainWindowHandle)
        $nodes = $root.FindAll([Windows.Automation.TreeScope]::Descendants,
            [Windows.Automation.Condition]::TrueCondition)
        foreach ($node in $nodes) {
            if ($node.Current.Name -like $Name -or $node.Current.AutomationId -eq $Name) {
                if ($Absent) { throw "Stale result for $Name" }
                return $node
            }
        }
        if ($Absent) { return }
    } while ($watch.Elapsed.TotalSeconds -lt 40)
    throw "Missing $Name"
}

function Invoke-Replay([string]$Expected) {
    $button = Find-Control "Run local replay"
    $button.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
    (Find-Control $Expected).Current.Name
}

function Assert-Cleared {
    Find-Control "pessimistic" -Absent
    Find-Control "Completed *" -Absent
    if ((Find-Control "Push to Library").Current.IsEnabled) { throw "Unexpected Library access" }
}

$completed = "Completed 2000 simulated events (native engine).*"
$engine = Join-Path $Folder "chronos-engine.exe"
$held = Join-Path $Folder "held.exe"
Move-Item -LiteralPath $engine -Destination $held
try {
    Invoke-Replay "Missing Chronos engine*"
} finally {
    Move-Item -LiteralPath $held -Destination $engine
}
Invoke-Replay $completed
(Find-Control "pessimistic").Current.Name
$field = (Find-Control "csv-path").GetCurrentPattern([Windows.Automation.ValuePattern]::Pattern)
"private-row" | Set-Content "$Folder\bad orders.csv" -Encoding ascii
$field.SetValue("$Folder\bad orders.csv")
(Find-Control "Inputs changed*").Current.Name
Assert-Cleared
Invoke-Replay "*Invalid Chronos CSV*"
Assert-Cleared
$field.SetValue("$Folder\local orders.csv")
Invoke-Replay $completed
(Find-Control "pessimistic").Current.Name

$button = Find-Control "Run local replay"
$button.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
(Find-Control "Running local Chronos*").Current.Name
$field.SetValue("$Folder\bad orders.csv")
$watch = [Diagnostics.Stopwatch]::StartNew()
while (!(Find-Control "Run local replay").Current.IsEnabled) {
    if ($watch.Elapsed.TotalSeconds -gt 40) { throw "Replay did not finish" }
}
(Find-Control "Inputs changed*").Current.Name
Assert-Cleared
