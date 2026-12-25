# Run from a verified build. Only the public files listed here enter the archives.
[CmdletBinding()]
param([string]$Destination = (Join-Path $PSScriptRoot '..\output'))

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$folder = [IO.Directory]::CreateDirectory($Destination).FullName

Push-Location -LiteralPath $root
try {
    $manifest = & node scripts/files.mjs
    if ($LASTEXITCODE -ne 0 -or !$manifest) {
        throw 'Could not verify the release files. Run npm run verify with Node.js 24.'
    }
    $lists = $manifest | ConvertFrom-Json
    $source = $lists.source
    $play = $lists.play
} finally { Pop-Location }

function Write-GameArchive([string]$name, [string[]]$files, [switch]$Playable) {
    $path = Join-Path $folder $name
    $stream = [IO.File]::Open($path, 'CreateNew', 'Write')
    try {
        $zip = [IO.Compression.ZipArchive]::new($stream, 'Create')
        try {
            foreach ($relative in ($files | Sort-Object)) {
                $target = if ($Playable -and $relative -eq 'PLAY.md') { 'README.md' } else { $relative }
                $entry = $zip.CreateEntry($target, 'Optimal')
                $entry.LastWriteTime = [DateTimeOffset]::new(2000, 1, 1, 0, 0, 0, [TimeSpan]::Zero)
                $sink = $entry.Open()
                try {
                    $file = Join-Path $root $relative
                    if ($Playable -and $relative -eq 'CREDITS.md') {
                        $text = [IO.File]::ReadAllText($file).Replace('(public/', '(dist/')
                        $bytes = [Text.Encoding]::UTF8.GetBytes($text)
                        $sink.Write($bytes, 0, $bytes.Length)
                    } else {
                        $reader = [IO.File]::OpenRead($file)
                        try { $reader.CopyTo($sink) } finally { $reader.Dispose() }
                    }
                } finally { $sink.Dispose() }
            }
        } finally { $zip.Dispose() }
    } finally { $stream.Dispose() }
    Get-FileHash -Algorithm SHA256 -LiteralPath $path
}

$names = @('Out-of-Bounds-Play.zip', 'Out-of-Bounds-Source.zip')
foreach ($name in $names) {
    if (Test-Path -LiteralPath (Join-Path $folder $name)) {
        throw "$name exists. Use -Destination to choose a new output folder."
    }
}
foreach ($file in ($source + $play)) {
    if (!(Test-Path -LiteralPath (Join-Path $root $file) -PathType Leaf)) {
        throw "Missing $file. Start from a complete source tree and run npm run verify."
    }
}
Write-GameArchive -name $names[0] -files $play -Playable
Write-GameArchive -name $names[1] -files $source
