"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.stopSystemVolume = stopSystemVolume;
exports.readSound = readSound;
exports.setSystemVolume = setSystemVolume;
exports.setSystemMuted = setSystemMuted;
// The computer's own output volume, for the mini player. macOS and Windows: elsewhere reading it gives null and
// the mini player keeps to the player's volume.
const child_process_1 = require("child_process");
const osascript = (script) => new Promise((resolve, reject) => (0, child_process_1.execFile)('/usr/bin/osascript', ['-e', script], { timeout: 3000 }, (err, out) => (err ? reject(err) : resolve(out))));
// Windows has no command for it. One PowerShell stays open and answers each line it is sent with one line, through
// the default output device's IAudioEndpointVolume (what the volume in the taskbar changes).
const HELPER = `
Add-Type -TypeDefinition @'
using System;
using System.Globalization;
using System.Runtime.InteropServices;
[ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int RegisterControlChangeNotify(IntPtr notify);
  int UnregisterControlChangeNotify(IntPtr notify);
  int GetChannelCount(out uint count);
  int SetMasterVolumeLevel(float level, ref Guid context);
  int SetMasterVolumeLevelScalar(float level, ref Guid context);
  int GetMasterVolumeLevel(out float level);
  int GetMasterVolumeLevelScalar(out float level);
  int SetChannelVolumeLevel(uint channel, float level, ref Guid context);
  int SetChannelVolumeLevelScalar(uint channel, float level, ref Guid context);
  int GetChannelVolumeLevel(uint channel, out float level);
  int GetChannelVolumeLevelScalar(uint channel, out float level);
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, ref Guid context);
  int GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
}
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
  int Activate(ref Guid id, int context, IntPtr parameters, [MarshalAs(UnmanagedType.IUnknown)] out object result);
}
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
  int EnumAudioEndpoints(int flow, int mask, out IntPtr devices);
  int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice device);
}
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
class MMDeviceEnumerator {}
public static class SystemVolume {
  // Asked each time: the default output can change, e.g. when headphones are plugged in.
  static IAudioEndpointVolume Endpoint() {
    IMMDevice device;
    Marshal.ThrowExceptionForHR(((IMMDeviceEnumerator)new MMDeviceEnumerator()).GetDefaultAudioEndpoint(0, 1, out device));
    Guid id = typeof(IAudioEndpointVolume).GUID;
    object endpoint;
    Marshal.ThrowExceptionForHR(device.Activate(ref id, 23, IntPtr.Zero, out endpoint));
    return (IAudioEndpointVolume)endpoint;
  }
  public static string Get() {
    IAudioEndpointVolume endpoint = Endpoint();
    float level;
    bool muted;
    Marshal.ThrowExceptionForHR(endpoint.GetMasterVolumeLevelScalar(out level));
    Marshal.ThrowExceptionForHR(endpoint.GetMute(out muted));
    return level.ToString("0.####", CultureInfo.InvariantCulture) + (muted ? " 1" : " 0");
  }
  public static void SetLevel(string level) {
    Guid context = Guid.Empty;
    IAudioEndpointVolume endpoint = Endpoint();
    Marshal.ThrowExceptionForHR(endpoint.SetMasterVolumeLevelScalar(float.Parse(level, CultureInfo.InvariantCulture), ref context));
    Marshal.ThrowExceptionForHR(endpoint.SetMute(false, ref context));
  }
  public static void SetMute(bool mute) {
    Guid context = Guid.Empty;
    Marshal.ThrowExceptionForHR(Endpoint().SetMute(mute, ref context));
  }
}
'@
while ($null -ne ($line = [Console]::In.ReadLine())) {
  $words = $line.Split(' ')
  try {
    switch ($words[0]) {
      'get' { $answer = [SystemVolume]::Get() }
      'set' { [SystemVolume]::SetLevel($words[1]); $answer = 'ok' }
      'mute' { [SystemVolume]::SetMute($words[1] -eq '1'); $answer = 'ok' }
      default { $answer = 'error' }
    }
  } catch { $answer = 'error' }
  [Console]::Out.WriteLine($answer)
  [Console]::Out.Flush()
}
`;
let helper = null;
let output = '';
const answers = []; // in the order the lines were sent
function startHelper() {
    const child = (0, child_process_1.spawn)('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(HELPER, 'utf16le').toString('base64')], {
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'ignore'],
    });
    child.stdout?.setEncoding('utf8');
    child.stdout?.on('data', (chunk) => {
        output += chunk;
        for (let end = output.indexOf('\n'); end >= 0; end = output.indexOf('\n')) {
            const line = output.slice(0, end).trim();
            output = output.slice(end + 1);
            answers.shift()?.(line);
        }
    });
    child.stdin?.on('error', () => { }); // it went away; 'exit' answers what was waiting
    child.on('error', (err) => console.error(`volume: ${err.message}`));
    child.on('exit', () => {
        if (helper === child)
            helper = null;
        output = '';
        for (const answer of answers.splice(0))
            answer(null);
    });
    return child;
}
// The first answer waits for PowerShell to start and compile the code above, a second or two.
function ask(line) {
    helper ??= startHelper();
    const child = helper;
    return new Promise((resolve) => {
        // One that stops answering is replaced, as later answers would come back in the wrong order.
        const timer = setTimeout(() => child.kill(), 15000);
        answers.push((answer) => {
            clearTimeout(timer);
            resolve(answer);
        });
        child.stdin?.write(`${line}\n`);
    });
}
// Closes the PowerShell (its 'exit' answers what was waiting); the next question starts another.
function stopSystemVolume() {
    helper?.kill();
}
async function readSound() {
    if (process.platform === 'win32') {
        const answer = /^([\d.]+) ([01])$/.exec((await ask('get')) ?? '');
        return answer ? { volume: Number(answer[1]), muted: answer[2] === '1' } : null;
    }
    if (process.platform !== 'darwin')
        return null;
    const out = await osascript('get volume settings').catch(() => '');
    const volume = /output volume:(\d+)/.exec(out); // "missing value" for outputs without a volume, such as some screens
    return volume ? { volume: Number(volume[1]) / 100, muted: out.includes('output muted:true') } : null;
}
// A slider sends many changes: one runs at a time, and only the newest of those waiting follows it.
let next = null;
let busy = null;
function apply(change) {
    next = change;
    busy ??= (async () => {
        while (next) {
            const now = next;
            next = null;
            await now().catch((err) => console.error(`volume: ${err.message}`));
        }
        busy = null;
    })();
    return busy;
}
// Turning it up or down also unmutes, as the volume keys do.
function setSystemVolume(volume) {
    const level = Math.min(Math.max(volume, 0), 1);
    if (process.platform === 'win32')
        return apply(() => ask(`set ${level}`));
    return apply(() => osascript(`set volume output volume ${Math.round(level * 100)} without output muted`));
}
function setSystemMuted(muted) {
    if (process.platform === 'win32')
        return apply(() => ask(`mute ${muted ? 1 : 0}`));
    return apply(() => osascript(`set volume ${muted ? 'with' : 'without'} output muted`));
}
