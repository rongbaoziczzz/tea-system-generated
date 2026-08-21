param(
  [Parameter(Mandatory = $true)][string]$PortName,
  [int]$BaudRate = 9600,
  [int]$DataBits = 8,
  [int]$StopBits = 1,
  [string]$Parity = 'None'
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)

$serial = $null
try {
  $parityValue = [System.Enum]::Parse([System.IO.Ports.Parity], $Parity, $true)
  $stopBitsValue = if ($StopBits -eq 2) {
    [System.IO.Ports.StopBits]::Two
  } else {
    [System.IO.Ports.StopBits]::One
  }

  $serial = [System.IO.Ports.SerialPort]::new(
    $PortName,
    $BaudRate,
    $parityValue,
    $DataBits,
    $stopBitsValue
  )
  $serial.Encoding = [System.Text.Encoding]::UTF8
  $serial.NewLine = "`n"
  $serial.ReadTimeout = 1000
  $serial.Open()
  [Console]::Out.WriteLine('__SERIAL_CONNECTED__')
  [Console]::Out.Flush()

  while ($serial.IsOpen) {
    try {
      $line = $serial.ReadLine().TrimEnd("`r")
      if ($line.Length -gt 0) {
        [Console]::Out.WriteLine($line)
        [Console]::Out.Flush()
      }
    } catch [System.TimeoutException] {
      continue
    }
  }
} finally {
  if ($null -ne $serial -and $serial.IsOpen) {
    $serial.Close()
  }
  if ($null -ne $serial) {
    $serial.Dispose()
  }
}
