param(
    [Parameter(Mandatory)][int]$AppProcessId,
    [Parameter(Mandatory)][string]$Selection
)
$ErrorActionPreference = 'Stop'

Add-Type @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public static class PersonalOsDialogTest {
    public delegate bool Visitor(IntPtr hwnd, IntPtr data);
    [DllImport("user32.dll")] public static extern bool EnumWindows(Visitor visit, IntPtr data);
    [DllImport("user32.dll")] public static extern bool EnumChildWindows(IntPtr hwnd, Visitor visit, IntPtr data);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint process);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern int GetClassName(IntPtr hwnd, StringBuilder name, int length);
    [DllImport("user32.dll")] public static extern int GetDlgCtrlID(IntPtr hwnd);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] public static extern bool IsChild(IntPtr parent, IntPtr child);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern IntPtr SendMessageTimeout(IntPtr hwnd, uint message, IntPtr parameter, string text, uint flags, uint time, out IntPtr result);
    [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr hwnd, uint message, IntPtr parameter, IntPtr data);

    private static string ClassName(IntPtr hwnd) {
        var name = new StringBuilder(256);
        GetClassName(hwnd, name, name.Capacity);
        return name.ToString();
    }

    public static bool Choose(uint requestedProcess, string selected, out string formClasses) {
        var appWindows = new List<IntPtr>();
        EnumWindows((hwnd, data) => {
            uint process;
            GetWindowThreadProcessId(hwnd, out process);
            if (process == requestedProcess && IsWindowVisible(hwnd)) appWindows.Add(hwnd);
            return true;
        }, IntPtr.Zero);
        var observed = new List<string>();
        foreach (var hwnd in appWindows) {
            var name = ClassName(hwnd);
            observed.Add(name);
            if (name != "#32770") continue;
            var childControls = new List<IntPtr>();
            EnumChildWindows(hwnd, (child, data) => { childControls.Add(child); return true; }, IntPtr.Zero);
            var filename = childControls.Find(child => GetDlgCtrlID(child) == 1148);
            var field = childControls.Find(child => ClassName(child) == "Edit" && (child == filename || IsChild(filename, child)));
            if (field == IntPtr.Zero) field = childControls.Find(child => ClassName(child) == "Edit" && IsWindowVisible(child));
            var button = childControls.Find(child => GetDlgCtrlID(child) == 1 && ClassName(child) == "Button");
            if (field == IntPtr.Zero || button == IntPtr.Zero) {
                foreach (var child in childControls) observed.Add(ClassName(child) + "/" + GetDlgCtrlID(child));
                continue;
            }
            IntPtr ignored;
            if (SendMessageTimeout(field, 0x000C, IntPtr.Zero, selected, 2, 1000, out ignored) != IntPtr.Zero) {
                formClasses = "";
                return PostMessage(hwnd, 0x0111, new IntPtr(1), button);
            }
        }
        formClasses = string.Join(", ", observed);
        return false;
    }
}
"@

$deadline = [DateTime]::UtcNow.AddSeconds(12)
$observed = ''
do {
    if ([PersonalOsDialogTest]::Choose($AppProcessId, $Selection, [ref]$observed)) { exit 0 }
    Start-Sleep -Milliseconds 130
} while ([DateTime]::UtcNow -lt $deadline)
throw "Could not interact with the application's Windows file picker. Controls: $observed"

