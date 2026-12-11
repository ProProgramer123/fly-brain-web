// Fly Brain key helper for macOS: the Swift counterpart of keys.ps1 (protocol in keys.js).
// Turns the fly's neural drives into key and mouse-button events for the game window, posted with
// CGEvent, and only while that game is the frontmost app. Anything held is released the moment the
// game loses focus, on R, on X and when stdin closes.
// Window ids are CGWindowIDs (what desktopCapturer's "window:<id>:0" holds); keys are Windows virtual
// key codes (what the key mappings store), translated to macOS key codes here.
// Build: scripts/build-keys-mac.sh (universal binary). Needs the Accessibility permission for Fly Brain.
import AppKit
import ApplicationServices
import Foundation

let vkToMac: [Int: CGKeyCode] = {
  var m: [Int: CGKeyCode] = [
    0x41: 0x00, 0x42: 0x0B, 0x43: 0x08, 0x44: 0x02, 0x45: 0x0E, 0x46: 0x03, 0x47: 0x05, 0x48: 0x04, 0x49: 0x22,
    0x4A: 0x26, 0x4B: 0x28, 0x4C: 0x25, 0x4D: 0x2E, 0x4E: 0x2D, 0x4F: 0x1F, 0x50: 0x23, 0x51: 0x0C, 0x52: 0x0F,
    0x53: 0x01, 0x54: 0x11, 0x55: 0x20, 0x56: 0x09, 0x57: 0x0D, 0x58: 0x07, 0x59: 0x10, 0x5A: 0x06,
    0x30: 0x1D, 0x31: 0x12, 0x32: 0x13, 0x33: 0x14, 0x34: 0x15, 0x35: 0x17, 0x36: 0x16, 0x37: 0x1A, 0x38: 0x1C, 0x39: 0x19,
    0x20: 0x31, 0x0D: 0x24, 0x09: 0x30, 0x1B: 0x35, 0x08: 0x33, 0x14: 0x39,
    0x25: 0x7B, 0x26: 0x7E, 0x27: 0x7C, 0x28: 0x7D, 0x2D: 0x72, 0x2E: 0x75, 0x24: 0x73, 0x23: 0x77, 0x21: 0x74, 0x22: 0x79,
    0x10: 0x38, 0x11: 0x3B, 0x12: 0x3A, 0xA0: 0x38, 0xA1: 0x3C, 0xA2: 0x3B, 0xA3: 0x3E, 0xA4: 0x3A, 0xA5: 0x3D, 0x5B: 0x37, 0x5C: 0x36,
    0xBD: 0x1B, 0xBB: 0x18, 0xDB: 0x21, 0xDD: 0x1E, 0xBA: 0x29, 0xDE: 0x27, 0xBC: 0x2B, 0xBE: 0x2F, 0xBF: 0x2C, 0xC0: 0x32, 0xDC: 0x2A,
    0x6A: 0x43, 0x6B: 0x45, 0x6D: 0x4E, 0x6E: 0x41, 0x6F: 0x4B,
  ]
  let fkeys: [CGKeyCode] = [0x7A, 0x78, 0x63, 0x76, 0x60, 0x61, 0x62, 0x64, 0x65, 0x6D, 0x67, 0x6F]
  for (i, k) in fkeys.enumerated() { m[0x70 + i] = k }
  let numpad: [CGKeyCode] = [0x52, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5B, 0x5C]
  for (i, k) in numpad.enumerated() { m[0x60 + i] = k }
  return m
}()
// Modifier keys need their flag on the event, or games that read modifier state miss them.
let modifierFlag: [CGKeyCode: CGEventFlags] = [0x38: .maskShift, 0x3C: .maskShift, 0x3B: .maskControl, 0x3E: .maskControl, 0x3A: .maskAlternate, 0x3D: .maskAlternate, 0x37: .maskCommand, 0x36: .maskCommand]

func say(_ s: String) { FileHandle.standardOutput.write((s + "\n").data(using: .utf8)!) }

var target: CGWindowID = 0
var held = Set<Int>()
var lastFg: Bool? = nil
let parentPid = getppid() // Fly Brain itself
let source = CGEventSource(stateID: .hidSystemState)

func ownerPid(_ id: CGWindowID) -> pid_t? {
  guard let info = CGWindowListCopyWindowInfo([.optionIncludingWindow], id) as? [[String: Any]], let w = info.first else { return nil }
  return w[kCGWindowOwnerPID as String] as? pid_t
}
// The frontmost app's pid: the owner of the topmost normal (layer 0) on-screen window.
func frontPid() -> pid_t? {
  guard let info = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] else { return nil }
  for w in info where (w[kCGWindowLayer as String] as? Int) == 0 { return w[kCGWindowOwnerPID as String] as? pid_t }
  return nil
}
func canSend() -> Bool {
  guard let fg = frontPid() else { return false }
  if target != 0 { return ownerPid(target) == fg }
  return fg != parentPid
}

func post(_ vk: Int, up: Bool) {
  if vk == 1 || vk == 2 || vk == 4 { // mouse buttons: left, right, middle, at the pointer
    let at = CGEvent(source: nil)?.location ?? .zero
    let (type, button): (CGEventType, CGMouseButton) = vk == 1 ? (up ? .leftMouseUp : .leftMouseDown, .left)
      : vk == 2 ? (up ? .rightMouseUp : .rightMouseDown, .right) : (up ? .otherMouseUp : .otherMouseDown, .center)
    CGEvent(mouseEventSource: source, mouseType: type, mouseCursorPosition: at, mouseButton: button)?.post(tap: .cghidEventTap)
    return
  }
  guard let code = vkToMac[vk], let e = CGEvent(keyboardEventSource: source, virtualKey: code, keyDown: !up) else { return }
  // keep every held modifier's flag on each event
  var flags = CGEventFlags()
  for k in held { if let c = vkToMac[k], let f = modifierFlag[c] { flags.insert(f) } }
  if let f = modifierFlag[code] { if up { flags.remove(f) } else { flags.insert(f) } }
  e.flags = flags
  e.post(tap: .cghidEventTap)
}
func sync(_ want: Set<Int>) {
  for k in held where !want.contains(k) { post(k, up: true); held.remove(k) }
  for k in want.sorted() where !held.contains(k) { held.insert(k); post(k, up: false) }
}
func releaseAll() { sync([]) }
func focus() {
  guard target != 0, let pid = ownerPid(target), let app = NSRunningApplication(processIdentifier: pid) else { return }
  app.unhide()
  app.activate(options: [.activateAllWindows])
}
func reportFocus(_ ok: Bool) { if ok != lastFg { lastFg = ok; say(ok ? "fg 1" : "fg 0") } }

func handle(_ raw: String) -> Bool {
  let cmd = raw.trimmingCharacters(in: .whitespaces)
  guard let op = cmd.first else { return true }
  let arg = cmd.dropFirst().trimmingCharacters(in: .whitespaces)
  switch op {
  case "T": releaseAll(); target = CGWindowID(arg) ?? 0; lastFg = nil
  case "O": break // Windows only: on macOS Fly Brain is the parent process
  case "F": focus()
  case "R": releaseAll()
  case "X": releaseAll(); return false
  case "S":
    let want = Set(arg.split(separator: ",").compactMap { Int($0) }.filter { $0 > 0 && $0 < 255 })
    let ok = canSend()
    if ok { sync(want) } else { releaseAll() }
    reportFocus(ok)
  default: say("err unknown command \(op)")
  }
  return true
}

setvbuf(stdout, nil, _IONBF, 0)
say("ready")
// Without Accessibility, macOS silently drops posted events; say so. Fly Brain asks for it from the Play page.
let trusted = AXIsProcessTrustedWithOptions([kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: false] as CFDictionary)
if !trusted { say("ax 0") }
while let line = readLine(strippingNewline: true) {
  if !handle(line) { exit(0) }
}
releaseAll()
