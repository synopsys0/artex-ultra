import Cocoa

final class ArtexAppDelegate: NSObject, NSApplicationDelegate {
    private var backend: Process?

    func applicationDidFinishLaunching(_ notification: Notification) {
        let script = Bundle.main.bundleURL.appendingPathComponent("Contents/Resources/launch.sh")
        let child = Process()
        child.executableURL = URL(fileURLWithPath: "/bin/bash")
        child.arguments = [script.path]
        child.environment = ProcessInfo.processInfo.environment
        child.terminationHandler = { _ in
            DispatchQueue.main.async {
                NSApplication.shared.terminate(nil)
            }
        }
        do {
            try child.run()
            backend = child
        } catch {
            let alert = NSAlert()
            alert.messageText = "ARTEX Ultra Local could not start"
            alert.informativeText = error.localizedDescription
            alert.alertStyle = .critical
            alert.runModal()
            NSApplication.shared.terminate(nil)
        }
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if let url = URL(string: "http://127.0.0.1:8877/") {
            NSWorkspace.shared.open(url)
        }
        return false
    }

    func applicationWillTerminate(_ notification: Notification) {
        if let child = backend, child.isRunning {
            child.terminationHandler = nil
            child.terminate()
            child.waitUntilExit()
        }
    }
}

let app = NSApplication.shared
let delegate = ArtexAppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
