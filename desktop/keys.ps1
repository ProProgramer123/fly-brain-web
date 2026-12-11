# Fly Brain key helper: turns the fly's neural drives into real key presses for the game window.
# Reads one command per line on stdin (protocol in keys.js). Keys are sent as hardware scan codes,
# which DirectInput and raw-input games read, and only while the target window is in front.
# Anything held is released the moment the target loses focus, on R, on X and when stdin closes.
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

public static class FlyKeys {
  [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
  [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
  [StructLayout(LayoutKind.Explicit)] struct InputUnion { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
  [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public InputUnion U; }

  [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, INPUT[] inputs, int size);
  [DllImport("user32.dll")] static extern uint MapVirtualKey(uint code, uint mapType);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint flags);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);

  public static long Target = 0, Own = 0;
  static readonly HashSet<int> Held = new HashSet<int>();

  static void Send(INPUT i) { SendInput(1, new[] { i }, Marshal.SizeOf(typeof(INPUT))); }

  static void Key(int vk, bool up) {
    INPUT i = new INPUT();
    if (vk == 1 || vk == 2 || vk == 4) {          // mouse buttons: left, right, middle
      i.type = 0;
      i.U.mi.dwFlags = vk == 1 ? (up ? 0x4u : 0x2u) : vk == 2 ? (up ? 0x10u : 0x8u) : (up ? 0x40u : 0x20u);
    } else {
      i.type = 1;
      uint flags = 0x8u | (up ? 0x2u : 0u);       // KEYEVENTF_SCANCODE (+ KEYUP)
      if (Extended(vk)) flags |= 0x1u;            // KEYEVENTF_EXTENDEDKEY: arrows, nav block, right ctrl/alt
      i.U.ki.wScan = (ushort)MapVirtualKey((uint)vk, 0);
      i.U.ki.dwFlags = flags;
    }
    Send(i);
  }
  static bool Extended(int vk) { return (vk >= 0x21 && vk <= 0x28) || vk == 0x2D || vk == 0x2E || vk == 0xA3 || vk == 0xA5 || vk == 0x5B || vk == 0x5C; }

  public static bool CanSend() {
    long fg = GetAncestor(GetForegroundWindow(), 2).ToInt64();   // GA_ROOT
    if (Target != 0) return fg == Target;
    return fg != 0 && fg != Own;
  }

  // Make exactly `want` held: release what is no longer wanted, press what is new.
  public static void Sync(HashSet<int> want) {
    foreach (int k in new List<int>(Held)) if (!want.Contains(k)) { Key(k, true); Held.Remove(k); }
    foreach (int k in want) if (!Held.Contains(k)) { Key(k, false); Held.Add(k); }
  }
  public static void ReleaseAll() { Sync(new HashSet<int>()); }

  public static void Focus() {
    if (Target == 0) return;
    IntPtr h = new IntPtr(Target);
    if (IsIconic(h)) ShowWindow(h, 9);              // SW_RESTORE
    SetForegroundWindow(h);
  }
}
"@

$lastFg = $null
function Report-Focus($ok) {
  if ($ok -ne $script:lastFg) { $script:lastFg = $ok; [Console]::Out.WriteLine($(if ($ok) { 'fg 1' } else { 'fg 0' })); [Console]::Out.Flush() }
}

[Console]::Out.WriteLine('ready'); [Console]::Out.Flush()
try {
  while ($null -ne ($line = [Console]::In.ReadLine())) {
    try {
      $cmd = $line.Trim(); if ($cmd.Length -eq 0) { continue }
      $op = $cmd.Substring(0, 1); $arg = $cmd.Substring(1).Trim()
      switch ($op) {
        'T' { [FlyKeys]::ReleaseAll(); [FlyKeys]::Target = [long]$arg; $script:lastFg = $null }
        'O' { [FlyKeys]::Own = [long]$arg }
        'F' { [FlyKeys]::Focus() }
        'R' { [FlyKeys]::ReleaseAll() }
        'X' { [FlyKeys]::ReleaseAll(); exit 0 }
        'S' {
          $want = New-Object 'System.Collections.Generic.HashSet[int]'
          if ($arg.Length -gt 0) { foreach ($k in $arg.Split(',')) { [void]$want.Add([int]$k) } }
          $ok = [FlyKeys]::CanSend()
          if ($ok) { [FlyKeys]::Sync($want) } else { [FlyKeys]::ReleaseAll() }
          Report-Focus $ok
        }
      }
    } catch {
      [Console]::Out.WriteLine("err $($_.Exception.Message)"); [Console]::Out.Flush()
    }
  }
} finally {
  [FlyKeys]::ReleaseAll()
}
