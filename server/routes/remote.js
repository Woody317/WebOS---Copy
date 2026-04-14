import express from 'express'
import { execFile } from 'child_process'

const router = express.Router()

const COMMAND_COOLDOWN_MS = {
  shutdown: 10000,
  restart: 10000,
  sleep: 8000,
  hibernate: 8000,
  media_prev: 500,
  media_next: 500,
  media_play_pause: 500,
  focus_assist_open: 900,
  stage_manager_open: 700,
  projection_open: 700,
  volume_set: 80,
  brightness_set: 80,
  wifi_set: 900,
  bluetooth_set: 900,
  hotspot_set: 1200,
  hdr_set: 1200
}

const MEDIA_KEY_CODES = {
  media_prev: 0xb1,
  media_next: 0xb0,
  media_play_pause: 0xb3
}

const HOTKEY_VK = {
  WIN: 0x5b,
  ALT: 0x12,
  TAB: 0x09,
  K: 0x4b,
  B: 0x42
}

const SLEEP_SCRIPT = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class PowerState {
  [DllImport("powrprof.dll", SetLastError = true)]
  public static extern bool SetSuspendState(bool hibernate, bool forceCritical, bool disableWakeEvent);
}
"@ -ErrorAction SilentlyContinue | Out-Null

$result = [PowerState]::SetSuspendState($false, $true, $false)
if (-not $result) {
  $err = [Runtime.InteropServices.Marshal]::GetLastWin32Error()
  throw "SetSuspendState failed: $err"
}
`

const AUDIO_SET_TYPE_SOURCE = `
using System;
using System.Runtime.InteropServices;

namespace WebOSRemoteAudio {
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IAudioEndpointVolume {
  int RegisterControlChangeNotify(IntPtr pNotify);
  int UnregisterControlChangeNotify(IntPtr pNotify);
  int GetChannelCount(out uint pnChannelCount);
  int SetMasterVolumeLevel(float fLevelDB, Guid pguidEventContext);
  int SetMasterVolumeLevelScalar(float fLevel, Guid pguidEventContext);
  int GetMasterVolumeLevel(out float pfLevelDB);
  int GetMasterVolumeLevelScalar(out float pfLevel);
  int SetChannelVolumeLevel(uint nChannel, float fLevelDB, Guid pguidEventContext);
  int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, Guid pguidEventContext);
  int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
  int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, Guid pguidEventContext);
  int GetMute(out bool pbMute);
  int GetVolumeStepInfo(out uint pnStep, out uint pnStepCount);
  int VolumeStepUp(Guid pguidEventContext);
  int VolumeStepDown(Guid pguidEventContext);
  int QueryHardwareSupport(out uint pdwHardwareSupportMask);
  int GetVolumeRange(out float pflVolumeMindB, out float pflVolumeMaxdB, out float pflVolumeIncrementdB);
}

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMMDeviceEnumerator {
  int NotImpl1();
  int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppDevice);
}

[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMMDevice {
  int Activate(ref Guid id, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object endpointVolume);
}

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
public class MMDeviceEnumeratorComObject {}

public static class AudioEndpointVolumeController {
  public static void SetScalar(float scalar) {
    IMMDeviceEnumerator enumerator = new MMDeviceEnumeratorComObject() as IMMDeviceEnumerator;
    IMMDevice device;
    Marshal.ThrowExceptionForHR(enumerator.GetDefaultAudioEndpoint(0, 1, out device));

    object endpointObj;
    Guid iid = typeof(IAudioEndpointVolume).GUID;
    Marshal.ThrowExceptionForHR(device.Activate(ref iid, 23, IntPtr.Zero, out endpointObj));

    IAudioEndpointVolume endpoint = (IAudioEndpointVolume)endpointObj;
    Guid context = Guid.Empty;
    Marshal.ThrowExceptionForHR(endpoint.SetMasterVolumeLevelScalar(scalar, context));
  }
}
}
`

const AUDIO_GET_TYPE_SOURCE = `
using System;
using System.Runtime.InteropServices;

namespace WebOSRemoteAudioState {
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IAudioEndpointVolume {
  int RegisterControlChangeNotify(IntPtr pNotify);
  int UnregisterControlChangeNotify(IntPtr pNotify);
  int GetChannelCount(out uint pnChannelCount);
  int SetMasterVolumeLevel(float fLevelDB, Guid pguidEventContext);
  int SetMasterVolumeLevelScalar(float fLevel, Guid pguidEventContext);
  int GetMasterVolumeLevel(out float pfLevelDB);
  int GetMasterVolumeLevelScalar(out float pfLevel);
  int SetChannelVolumeLevel(uint nChannel, float fLevelDB, Guid pguidEventContext);
  int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, Guid pguidEventContext);
  int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
  int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, Guid pguidEventContext);
  int GetMute(out bool pbMute);
  int GetVolumeStepInfo(out uint pnStep, out uint pnStepCount);
  int VolumeStepUp(Guid pguidEventContext);
  int VolumeStepDown(Guid pguidEventContext);
  int QueryHardwareSupport(out uint pdwHardwareSupportMask);
  int GetVolumeRange(out float pflVolumeMindB, out float pflVolumeMaxdB, out float pflVolumeIncrementdB);
}

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMMDeviceEnumerator {
  int NotImpl1();
  int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppDevice);
}

[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMMDevice {
  int Activate(ref Guid id, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object endpointVolume);
}

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
public class MMDeviceEnumeratorComObject {}

public static class AudioEndpointVolumeReader {
  public static float GetScalar() {
    IMMDeviceEnumerator enumerator = new MMDeviceEnumeratorComObject() as IMMDeviceEnumerator;
    IMMDevice device;
    Marshal.ThrowExceptionForHR(enumerator.GetDefaultAudioEndpoint(0, 1, out device));

    object endpointObj;
    Guid iid = typeof(IAudioEndpointVolume).GUID;
    Marshal.ThrowExceptionForHR(device.Activate(ref iid, 23, IntPtr.Zero, out endpointObj));

    IAudioEndpointVolume endpoint = (IAudioEndpointVolume)endpointObj;
    float scalar;
    Marshal.ThrowExceptionForHR(endpoint.GetMasterVolumeLevelScalar(out scalar));
    return scalar;
  }
}
}
`

const HOTKEY_TYPE_SOURCE = `
using System;
using System.Runtime.InteropServices;
public static class WebOSHotkeySender {
  [DllImport("user32.dll", SetLastError = true)]
  public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
}
`

const WIFI_ADAPTER_SELECTOR = `
$adapter = Get-NetAdapter -ErrorAction SilentlyContinue |
  Where-Object {
    $_.Name -match 'Wi-?Fi|WLAN' -or
    $_.InterfaceDescription -match 'Wireless|Wi-?Fi|802\\.11'
  } |
  Sort-Object -Property @{ Expression = { if ($_.Status -eq 'Up') { 0 } elseif ($_.Status -eq 'Dormant') { 1 } else { 2 } } } |
  Select-Object -First 1
`

const BLUETOOTH_ADAPTER_SELECTOR = `
$devices = Get-PnpDevice -Class Bluetooth -ErrorAction SilentlyContinue

$adapter = $devices |
  Where-Object {
    $_.InstanceId -match '^USB\\' -and
    $_.FriendlyName -match 'Bluetooth|蓝牙|Adapter|Radio|适配器'
  } |
  Select-Object -First 1

if (-not $adapter) {
  $adapter = $devices |
    Where-Object {
      $_.FriendlyName -match 'Bluetooth Adapter|MediaTek|Intel|Realtek|Qualcomm|Adapter|Radio|蓝牙适配器|蓝牙'
    } |
    Where-Object {
      $_.InstanceId -notmatch '^BTHLEDEVICE\\' -and
      $_.InstanceId -notmatch '^BTHENUM\\'
    } |
    Select-Object -First 1
}
`

const BLUETOOTH_NET_ADAPTER_SELECTOR = `
$panAdapter = Get-NetAdapter -ErrorAction SilentlyContinue |
  Where-Object {
    $_.Name -match 'Bluetooth|蓝牙' -or
    $_.InterfaceDescription -match 'Bluetooth|蓝牙'
  } |
  Sort-Object -Property @{ Expression = { if ($_.Status -eq 'Up') { 0 } else { 1 } } } |
  Select-Object -First 1
`

const WIFI_STATE_SCRIPT = `
${WIFI_ADAPTER_SELECTOR}
if (-not $adapter) {
  @{ available = $false; enabled = $false; name = ''; status = 'NotFound' } | ConvertTo-Json -Compress
  exit 0
}

$enabled = $adapter.Status -ne 'Disabled' -and $adapter.Status -ne 'Not Present'
@{
  available = $true
  enabled = [bool]$enabled
  name = [string]$adapter.Name
  status = [string]$adapter.Status
} | ConvertTo-Json -Compress
`

const BLUETOOTH_STATE_SCRIPT = `
${BLUETOOTH_ADAPTER_SELECTOR}
${BLUETOOTH_NET_ADAPTER_SELECTOR}

if (-not $adapter -and -not $panAdapter) {
  @{ available = $false; enabled = $false; name = ''; status = 'NotFound' } | ConvertTo-Json -Compress
  exit 0
}

$enabled = $false
$name = ''
$status = 'NotFound'
$source = ''

if ($adapter) {
  $enabled = $adapter.Status -eq 'OK'
  $name = [string]$adapter.FriendlyName
  $status = [string]$adapter.Status
  $source = 'pnp'
} elseif ($panAdapter) {
  $enabled = $panAdapter.Status -ne 'Disabled' -and $panAdapter.Status -ne 'Not Present'
  $name = [string]$panAdapter.Name
  $status = [string]$panAdapter.Status
  $source = 'netadapter'
}

@{
  available = $true
  enabled = [bool]$enabled
  name = [string]$name
  status = [string]$status
  source = [string]$source
  instanceId = [string]($adapter.InstanceId)
} | ConvertTo-Json -Compress
`

const HOTSPOT_STATE_SCRIPT = `
$output = (netsh wlan show hostednetwork 2>&1 | Out-String)
$started = $output -match 'Status\\s*:\\s*Started|状态\\s*:\\s*已启动|状态\\s*:\\s*启动'
$unsupported = $output -match 'not supported|不受支持|不支持|couldn''t|无法'

@{
  available = [bool](-not $unsupported)
  enabled = [bool]$started
} | ConvertTo-Json -Compress
`

const HDR_STATE_SCRIPT = `
$candidates = @(
  @{ Path = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\VideoSettings'; Name = 'EnableHDR' },
  @{ Path = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\VideoSettings'; Name = 'HdrEnabled' },
  @{ Path = 'HKCU:\\Software\\WebOSShare\\ControlCenter'; Name = 'HdrEnabled' }
)

$found = $null
foreach ($item in $candidates) {
  try {
    $val = (Get-ItemProperty -Path $item.Path -Name $item.Name -ErrorAction Stop).$($item.Name)
    $found = @{ path = $item.Path; name = $item.Name; value = [int]$val }
    break
  } catch {}
}

if (-not $found) {
  $found = @{ path = 'HKCU:\\Software\\WebOSShare\\ControlCenter'; name = 'HdrEnabled'; value = 0 }
}

@{
  available = $true
  enabled = [bool]($found.value -eq 1)
  source = [string]($found.path + '::' + $found.name)
} | ConvertTo-Json -Compress
`

const VOLUME_STATE_SCRIPT = `
if (-not ("WebOSRemoteAudioState.AudioEndpointVolumeReader" -as [type])) {
Add-Type -TypeDefinition @"
${AUDIO_GET_TYPE_SOURCE}
"@ -ErrorAction SilentlyContinue | Out-Null
}

$scalar = [WebOSRemoteAudioState.AudioEndpointVolumeReader]::GetScalar()
$value = [int][math]::Round([math]::Max(0, [math]::Min(1, $scalar)) * 100)
@{ available = $true; value = $value } | ConvertTo-Json -Compress
`

const BRIGHTNESS_STATE_SCRIPT = `
$monitor = Get-WmiObject -Namespace root/WMI -Class WmiMonitorBrightness -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $monitor) {
  @{ available = $false; value = 50 } | ConvertTo-Json -Compress
  exit 0
}

@{ available = $true; value = [int]$monitor.CurrentBrightness } | ConvertTo-Json -Compress
`

const buildSetVolumeScript = (value) => `
$target = [math]::Max(0, [math]::Min(100, [int]${value}))
$scalar = [float]($target / 100)

if (-not ("WebOSRemoteAudio.AudioEndpointVolumeController" -as [type])) {
Add-Type -TypeDefinition @"
${AUDIO_SET_TYPE_SOURCE}
"@ -ErrorAction SilentlyContinue | Out-Null
}

[WebOSRemoteAudio.AudioEndpointVolumeController]::SetScalar($scalar)
`

const buildSetBrightnessScript = (value) => `
$target = [math]::Max(0, [math]::Min(100, [int]${value}))

$monitor = Get-WmiObject -Namespace root/WMI -Class WmiMonitorBrightnessMethods -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $monitor) {
  throw "当前设备不支持亮度调节（常见于外接显示器）"
}

$null = $monitor.WmiSetBrightness(1, [byte]$target)
`

const buildSetWifiScript = (enabled) => `
$shouldEnable = ${enabled ? '$true' : '$false'}
${WIFI_ADAPTER_SELECTOR}

if (-not $adapter) {
  throw "未找到 Wi-Fi 网卡"
}

$adapterName = [string]$adapter.Name
$adminState = if ($shouldEnable) { 'enabled' } else { 'disabled' }

if ($shouldEnable) {
  try {
    Enable-NetAdapter -Name $adapterName -Confirm:$false -ErrorAction Stop | Out-Null
  } catch {
    $primaryError = $_.Exception.Message
    try {
      $fallback = (netsh interface set interface name="$adapterName" admin=$adminState 2>&1 | Out-String)
      if ($LASTEXITCODE -ne 0) {
        throw $fallback.Trim()
      }
    } catch {
      throw "Wi-Fi 切换失败: $primaryError; 回退失败: $($_.Exception.Message)。可能需要管理员权限。"
    }
  }
} else {
  try {
    Disable-NetAdapter -Name $adapterName -Confirm:$false -ErrorAction Stop | Out-Null
  } catch {
    $primaryError = $_.Exception.Message
    try {
      $fallback = (netsh interface set interface name="$adapterName" admin=$adminState 2>&1 | Out-String)
      if ($LASTEXITCODE -ne 0) {
        throw $fallback.Trim()
      }
    } catch {
      throw "Wi-Fi 切换失败: $primaryError; 回退失败: $($_.Exception.Message)。可能需要管理员权限。"
    }
  }
}
`

const buildSetBluetoothScript = (enabled) => `
$shouldEnable = ${enabled ? '$true' : '$false'}
${BLUETOOTH_ADAPTER_SELECTOR}
${BLUETOOTH_NET_ADAPTER_SELECTOR}

if ($adapter) {
  try {
    if ($shouldEnable) {
      Enable-PnpDevice -InstanceId $adapter.InstanceId -Confirm:$false -ErrorAction Stop | Out-Null
    } else {
      Disable-PnpDevice -InstanceId $adapter.InstanceId -Confirm:$false -ErrorAction Stop | Out-Null
    }
    return
  } catch {
    $primaryError = $_.Exception.Message

    if ($panAdapter) {
      try {
        if ($shouldEnable) {
          Enable-NetAdapter -Name $panAdapter.Name -Confirm:$false -ErrorAction Stop | Out-Null
        } else {
          Disable-NetAdapter -Name $panAdapter.Name -Confirm:$false -ErrorAction Stop | Out-Null
        }
        return
      } catch {
        throw "蓝牙切换失败: $primaryError; 回退失败: $($_.Exception.Message)。可能需要管理员权限。"
      }
    }

    throw "蓝牙切换失败: $primaryError。可能需要管理员权限。"
  }
}

if ($panAdapter) {
  if ($shouldEnable) {
    Enable-NetAdapter -Name $panAdapter.Name -Confirm:$false -ErrorAction Stop | Out-Null
  } else {
    Disable-NetAdapter -Name $panAdapter.Name -Confirm:$false -ErrorAction Stop | Out-Null
  }
  return
}

throw "未找到蓝牙适配器"
`

const buildSetHotspotScript = (enabled) => `
$shouldEnable = ${enabled ? '$true' : '$false'}

if ($shouldEnable) {
  netsh wlan set hostednetwork mode=allow | Out-Null
  $result = (netsh wlan start hostednetwork 2>&1 | Out-String)
  if ($LASTEXITCODE -ne 0 -or $result -match 'not supported|不支持|failed|失败|无法|couldn''t') {
    throw ('热点开启失败: ' + $result.Trim())
  }
} else {
  $result = (netsh wlan stop hostednetwork 2>&1 | Out-String)
  if ($LASTEXITCODE -ne 0 -and $result -match 'failed|失败|无法') {
    throw ('热点关闭失败: ' + $result.Trim())
  }
}
`

const buildSetHdrScript = (enabled) => `
$target = ${enabled ? 1 : 0}
$targets = @(
  @{ Path = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\VideoSettings'; Name = 'EnableHDR' },
  @{ Path = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\VideoSettings'; Name = 'HdrEnabled' },
  @{ Path = 'HKCU:\\Software\\WebOSShare\\ControlCenter'; Name = 'HdrEnabled' }
)

function Get-HdrValue {
  param([array]$Candidates)

  foreach ($item in $Candidates) {
    try {
      $val = (Get-ItemProperty -Path $item.Path -Name $item.Name -ErrorAction Stop).$($item.Name)
      return [int]$val
    } catch {}
  }

  return $null
}

$before = Get-HdrValue -Candidates $targets
if ($null -eq $before) {
  $before = 0
}

if ($before -ne $target) {
${buildSendHotkeyScript([HOTKEY_VK.WIN, HOTKEY_VK.ALT, HOTKEY_VK.B], 140)}
  Start-Sleep -Milliseconds 1400
}

$afterHotkey = Get-HdrValue -Candidates $targets
if ($null -eq $afterHotkey) {
  $afterHotkey = $before
}

if ($afterHotkey -ne $target) {
  foreach ($item in $targets) {
    if (-not (Test-Path $item.Path)) {
      New-Item -Path $item.Path -Force | Out-Null
    }

    Set-ItemProperty -Path $item.Path -Name $item.Name -Type DWord -Value $target -Force
  }
}

$final = Get-HdrValue -Candidates $targets
if ($null -eq $final) {
  $final = $target
}

if ($final -ne $target) {
  throw "HDR 切换未生效，请确认显示器/系统均支持 HDR，并尝试以管理员权限运行服务。"
}
`

const buildOpenFocusAssistantScript = () => `
$settingsUris = @(
  'ms-settings:focusassist',
  'ms-settings:quietmomentshome',
  'ms-settings:quiethours'
)

$opened = $false
foreach ($uri in $settingsUris) {
  try {
    Start-Process $uri -ErrorAction Stop
    $opened = $true
    break
  } catch {}
}

if (-not $opened) {
  throw "无法打开专注助手设置"
}
`

const commandLastRun = new Map()

const runProcess = (file, args = [], timeout = 5000) => {
  return new Promise((resolve, reject) => {
    execFile(
      file,
      args,
      {
        windowsHide: true,
        timeout
      },
      (error, stdout, stderr) => {
        if (error) {
          error.stdout = stdout
          error.stderr = stderr
          reject(error)
          return
        }

        resolve({
          stdout: String(stdout || '').trim(),
          stderr: String(stderr || '').trim()
        })
      }
    )
  })
}

const runPowerShellScript = (script, timeout = 6000) => {
  return runProcess(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
    timeout
  )
}

const parseJsonLikeObject = (rawText, fallback = {}) => {
  const text = String(rawText || '').trim()
  if (!text) return { ...fallback }

  try {
    const parsed = JSON.parse(text)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed
    }
    return { ...fallback }
  } catch {
    return { ...fallback }
  }
}

const runPowerShellJson = async (script, timeout, fallback = {}) => {
  try {
    const result = await runPowerShellScript(script, timeout)
    return parseJsonLikeObject(result?.stdout, fallback)
  } catch (error) {
    const message = String(error?.stderr || error?.message || '').trim()
    return {
      ...fallback,
      _error: message || 'unknown-error'
    }
  }
}

const buildSendHotkeyScript = (vkCodes, holdMs = 80) => {
  const sequence = Array.isArray(vkCodes) ? vkCodes.filter((vk) => Number.isInteger(vk)) : []
  if (!sequence.length) {
    return ''
  }

  const keyDown = sequence
    .map((vk) => `[WebOSHotkeySender]::keybd_event([byte]${vk}, 0, 0, [UIntPtr]::Zero)`)
    .join('\n')

  const keyUp = [...sequence]
    .reverse()
    .map((vk) => `[WebOSHotkeySender]::keybd_event([byte]${vk}, 0, 2, [UIntPtr]::Zero)`)
    .join('\n')

  const normalizedHoldMs = Math.max(20, Math.min(500, Number(holdMs) || 80))

  return `
if (-not ("WebOSHotkeySender" -as [type])) {
Add-Type -TypeDefinition @"
${HOTKEY_TYPE_SOURCE}
"@ -ErrorAction SilentlyContinue | Out-Null
}

${keyDown}
Start-Sleep -Milliseconds ${normalizedHoldMs}
${keyUp}
`
}

const sendMediaKey = (vkCode) => {
  const script = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class MediaKeySender {
  [DllImport("user32.dll", SetLastError = true)]
  public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
}
"@ -ErrorAction SilentlyContinue | Out-Null

$vk = [byte]${vkCode}
[MediaKeySender]::keybd_event($vk, 0, 0, [UIntPtr]::Zero)
Start-Sleep -Milliseconds 60
[MediaKeySender]::keybd_event($vk, 0, 2, [UIntPtr]::Zero)
`

  return runPowerShellScript(script, 4000)
}

const COMMANDS = {
  shutdown: {
    key: 'shutdown',
    label: '关机',
    category: 'power',
    dangerous: true,
    supportedPlatforms: ['win32'],
    execute: () => runProcess('shutdown', ['/s', '/t', '0'], 4000)
  },
  restart: {
    key: 'restart',
    label: '重启',
    category: 'power',
    dangerous: true,
    supportedPlatforms: ['win32'],
    execute: () => runProcess('shutdown', ['/r', '/t', '0'], 4000)
  },
  sleep: {
    key: 'sleep',
    label: '睡眠',
    category: 'power',
    dangerous: true,
    supportedPlatforms: ['win32'],
    execute: () => runPowerShellScript(SLEEP_SCRIPT, 7000)
  },
  hibernate: {
    key: 'hibernate',
    label: '休眠',
    category: 'power',
    dangerous: true,
    supportedPlatforms: ['win32'],
    execute: () => runProcess('shutdown', ['/h'], 4000)
  },
  media_prev: {
    key: 'media_prev',
    label: '上一首',
    category: 'media',
    dangerous: false,
    supportedPlatforms: ['win32'],
    execute: () => sendMediaKey(MEDIA_KEY_CODES.media_prev)
  },
  media_next: {
    key: 'media_next',
    label: '下一首',
    category: 'media',
    dangerous: false,
    supportedPlatforms: ['win32'],
    execute: () => sendMediaKey(MEDIA_KEY_CODES.media_next)
  },
  media_play_pause: {
    key: 'media_play_pause',
    label: '播放/暂停',
    category: 'media',
    dangerous: false,
    supportedPlatforms: ['win32'],
    execute: () => sendMediaKey(MEDIA_KEY_CODES.media_play_pause)
  },
  focus_assist_open: {
    key: 'focus_assist_open',
    label: '专注助手',
    category: 'utility',
    dangerous: false,
    supportedPlatforms: ['win32'],
    broadcast: false,
    execute: () => runPowerShellScript(buildOpenFocusAssistantScript(), 5000)
  },
  stage_manager_open: {
    key: 'stage_manager_open',
    label: '台前调度',
    category: 'utility',
    dangerous: false,
    supportedPlatforms: ['win32'],
    broadcast: false,
    execute: () => runPowerShellScript(buildSendHotkeyScript([HOTKEY_VK.WIN, HOTKEY_VK.TAB], 120), 3000)
  },
  projection_open: {
    key: 'projection_open',
    label: '投影',
    category: 'utility',
    dangerous: false,
    supportedPlatforms: ['win32'],
    broadcast: false,
    execute: () => runPowerShellScript(buildSendHotkeyScript([HOTKEY_VK.WIN, HOTKEY_VK.K], 120), 3000)
  },
  volume_set: {
    key: 'volume_set',
    label: '音量',
    category: 'audio',
    dangerous: false,
    supportedPlatforms: ['win32'],
    broadcast: false,
    expectsValue: true,
    minValue: 0,
    maxValue: 100,
    step: 1,
    execute: ({ value }) => runPowerShellScript(buildSetVolumeScript(value), 6000)
  },
  brightness_set: {
    key: 'brightness_set',
    label: '亮度',
    category: 'display',
    dangerous: false,
    supportedPlatforms: ['win32'],
    broadcast: false,
    expectsValue: true,
    minValue: 0,
    maxValue: 100,
    step: 1,
    execute: ({ value }) => runPowerShellScript(buildSetBrightnessScript(value), 7000)
  },
  wifi_set: {
    key: 'wifi_set',
    label: 'Wi-Fi',
    category: 'connectivity',
    dangerous: false,
    supportedPlatforms: ['win32'],
    broadcast: false,
    expectsToggle: true,
    execute: ({ enabled }) => runPowerShellScript(buildSetWifiScript(enabled), 8000)
  },
  bluetooth_set: {
    key: 'bluetooth_set',
    label: '蓝牙',
    category: 'connectivity',
    dangerous: false,
    supportedPlatforms: ['win32'],
    broadcast: false,
    expectsToggle: true,
    execute: ({ enabled }) => runPowerShellScript(buildSetBluetoothScript(enabled), 9000)
  },
  hotspot_set: {
    key: 'hotspot_set',
    label: '热点',
    category: 'connectivity',
    dangerous: false,
    supportedPlatforms: ['win32'],
    broadcast: false,
    expectsToggle: true,
    execute: ({ enabled }) => runPowerShellScript(buildSetHotspotScript(enabled), 10000)
  },
  hdr_set: {
    key: 'hdr_set',
    label: 'HDR',
    category: 'display',
    dangerous: false,
    supportedPlatforms: ['win32'],
    broadcast: false,
    expectsToggle: true,
    execute: ({ enabled }) => runPowerShellScript(buildSetHdrScript(enabled), 7000)
  }
}

const isCommandSupportedOnCurrentPlatform = (commandMeta) => {
  if (!commandMeta?.supportedPlatforms?.length) return true
  return commandMeta.supportedPlatforms.includes(process.platform)
}

const getCommandPublicInfo = (commandMeta) => {
  const base = {
    key: commandMeta.key,
    label: commandMeta.label,
    category: commandMeta.category,
    dangerous: Boolean(commandMeta.dangerous),
    supported: isCommandSupportedOnCurrentPlatform(commandMeta)
  }

  if (commandMeta.expectsValue) {
    return {
      ...base,
      expectsValue: true,
      minValue: Number(commandMeta.minValue ?? 0),
      maxValue: Number(commandMeta.maxValue ?? 100),
      step: Number(commandMeta.step ?? 1)
    }
  }

  if (commandMeta.expectsToggle) {
    return {
      ...base,
      expectsToggle: true
    }
  }

  return base
}

const normalizeCommandValue = (rawValue, commandMeta) => {
  const numericValue = Number(rawValue)
  if (!Number.isFinite(numericValue)) {
    return null
  }

  const minValue = Number(commandMeta.minValue ?? 0)
  const maxValue = Number(commandMeta.maxValue ?? 100)
  const clamped = Math.min(maxValue, Math.max(minValue, numericValue))
  return Math.round(clamped)
}

const normalizeBooleanLike = (rawValue) => {
  if (typeof rawValue === 'boolean') return rawValue

  if (typeof rawValue === 'number') {
    if (rawValue === 1) return true
    if (rawValue === 0) return false
    return null
  }

  const text = String(rawValue || '').trim().toLowerCase()
  if (!text) return null

  if (['true', '1', 'on', 'enable', 'enabled', 'open', 'yes', 'y'].includes(text)) return true
  if (['false', '0', 'off', 'disable', 'disabled', 'close', 'no', 'n'].includes(text)) return false

  return null
}

const normalizeCommandToggle = (rawValue) => {
  return normalizeBooleanLike(rawValue)
}

const readRequesterIp = (req) => {
  const forwarded = String(req.headers['x-forwarded-for'] || '')
  if (forwarded) {
    return forwarded.split(',')[0].trim()
  }
  return String(req.socket?.remoteAddress || '')
}

const checkAndTouchCooldown = (deviceId, commandKey) => {
  const now = Date.now()
  const cooldown = COMMAND_COOLDOWN_MS[commandKey] ?? 500
  const mapKey = `${deviceId}:${commandKey}`
  const lastRun = commandLastRun.get(mapKey) || 0
  const elapsed = now - lastRun

  if (elapsed < cooldown) {
    return {
      allowed: false,
      retryAfterMs: cooldown - elapsed
    }
  }

  commandLastRun.set(mapKey, now)
  return {
    allowed: true,
    retryAfterMs: 0
  }
}

const fetchControlCenterState = async () => {
  if (process.platform !== 'win32') {
    return {
      wifi: { available: false, enabled: false, name: '' },
      bluetooth: { available: false, enabled: false, name: '' },
      hotspot: { available: false, enabled: false },
      hdr: { available: false, enabled: false },
      brightness: { available: false, value: 50 },
      volume: { available: false, value: 50 },
      warnings: ['当前系统不支持控制中心硬件控制']
    }
  }

  const [wifiRaw, bluetoothRaw, hotspotRaw, hdrRaw, brightnessRaw, volumeRaw] = await Promise.all([
    runPowerShellJson(WIFI_STATE_SCRIPT, 6000, { available: false, enabled: false, name: '' }),
    runPowerShellJson(BLUETOOTH_STATE_SCRIPT, 7000, { available: false, enabled: false, name: '' }),
    runPowerShellJson(HOTSPOT_STATE_SCRIPT, 7000, { available: false, enabled: false }),
    runPowerShellJson(HDR_STATE_SCRIPT, 5000, { available: true, enabled: false }),
    runPowerShellJson(BRIGHTNESS_STATE_SCRIPT, 6000, { available: false, value: 50 }),
    runPowerShellJson(VOLUME_STATE_SCRIPT, 6000, { available: false, value: 50 })
  ])

  const warnings = []
  const collectWarning = (source, payload) => {
    if (!payload || !payload._error) return
    warnings.push(`${source}: ${payload._error}`)
  }

  collectWarning('wifi', wifiRaw)
  collectWarning('bluetooth', bluetoothRaw)
  collectWarning('hotspot', hotspotRaw)
  collectWarning('hdr', hdrRaw)
  collectWarning('brightness', brightnessRaw)
  collectWarning('volume', volumeRaw)

  const normalizePercent = (value, fallback = 50) => {
    const num = Number(value)
    if (!Number.isFinite(num)) return fallback
    return Math.max(0, Math.min(100, Math.round(num)))
  }

  return {
    wifi: {
      available: Boolean(wifiRaw.available),
      enabled: Boolean(wifiRaw.enabled),
      name: String(wifiRaw.name || '')
    },
    bluetooth: {
      available: Boolean(bluetoothRaw.available),
      enabled: Boolean(bluetoothRaw.enabled),
      name: String(bluetoothRaw.name || '')
    },
    hotspot: {
      available: Boolean(hotspotRaw.available),
      enabled: Boolean(hotspotRaw.enabled)
    },
    hdr: {
      available: Boolean(hdrRaw.available),
      enabled: Boolean(hdrRaw.enabled)
    },
    brightness: {
      available: Boolean(brightnessRaw.available),
      value: normalizePercent(brightnessRaw.value, 50)
    },
    volume: {
      available: Boolean(volumeRaw.available),
      value: normalizePercent(volumeRaw.value, 50)
    },
    warnings
  }
}

router.get('/capabilities', (req, res) => {
  const commands = Object.values(COMMANDS).map(getCommandPublicInfo)

  res.json({
    success: true,
    platform: process.platform,
    commands
  })
})

router.get('/control-center-state', async (req, res) => {
  try {
    const state = await fetchControlCenterState()

    res.json({
      success: true,
      platform: process.platform,
      state,
      timestamp: Date.now()
    })
  } catch (error) {
    const message = String(error?.stderr || error?.message || '').trim() || '读取控制中心状态失败'

    res.status(500).json({
      error: message
    })
  }
})

router.post('/command', async (req, res) => {
  try {
    const rawCommand = typeof req.body?.command === 'string' ? req.body.command.trim() : ''
    if (!rawCommand) {
      return res.status(400).json({ error: '缺少 command 参数' })
    }

    const commandMeta = COMMANDS[rawCommand]
    if (!commandMeta) {
      return res.status(400).json({ error: '不支持的命令' })
    }

    if (!isCommandSupportedOnCurrentPlatform(commandMeta)) {
      return res.status(501).json({ error: `当前系统不支持命令：${commandMeta.label}` })
    }

    let normalizedValue = null
    if (commandMeta.expectsValue) {
      normalizedValue = normalizeCommandValue(req.body?.value, commandMeta)
      if (normalizedValue === null) {
        return res.status(400).json({
          error: `命令 ${commandMeta.label} 需要数值参数 value（${commandMeta.minValue}-${commandMeta.maxValue}）`
        })
      }
    }

    let normalizedToggle = null
    if (commandMeta.expectsToggle) {
      normalizedToggle = normalizeCommandToggle(req.body?.enabled ?? req.body?.value)
      if (normalizedToggle === null) {
        return res.status(400).json({
          error: `命令 ${commandMeta.label} 需要布尔参数 enabled（true/false）`
        })
      }
    }

    const requesterId = req.user?.deviceId || 'unknown-device'
    const requesterName = req.user?.deviceName || req.user?.deviceId || '未知设备'

    const cooldownCheck = checkAndTouchCooldown(requesterId, rawCommand)
    if (!cooldownCheck.allowed) {
      return res.status(429).json({
        error: `命令执行过于频繁，请稍后重试`,
        retryAfterMs: cooldownCheck.retryAfterMs
      })
    }

    await commandMeta.execute({
      value: normalizedValue,
      enabled: normalizedToggle
    })

    const commandLabelSuffix = normalizedValue !== null
      ? ` (${normalizedValue}%)`
      : normalizedToggle !== null
        ? normalizedToggle ? ' (开启)' : ' (关闭)'
        : ''

    const wsManager = req.app.locals.wsManager
    if (wsManager?.broadcast && commandMeta.broadcast !== false) {
      wsManager.broadcast('notification', {
        type: 'remote-command',
        title: '远程控制',
        message: `${requesterName} 执行了 ${commandMeta.label}${commandLabelSuffix}`,
        icon: '🎮',
        command: rawCommand
      })
    }

    return res.json({
      success: true,
      command: commandMeta.key,
      label: commandMeta.label,
      category: commandMeta.category,
      value: normalizedValue,
      enabled: normalizedToggle,
      requestedBy: requesterName,
      requesterIp: readRequesterIp(req),
      executedAt: new Date().toISOString()
    })
  } catch (error) {
    const stderrText = String(error?.stderr || '').trim()
    const normalizedMessage = stderrText || String(error?.message || '命令执行失败')

    console.error('[REMOTE] ❌ 命令执行失败:', normalizedMessage)

    return res.status(500).json({
      error: normalizedMessage
    })
  }
})

export default router
