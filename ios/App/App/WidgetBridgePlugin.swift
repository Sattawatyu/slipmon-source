import Foundation
import Capacitor
import WidgetKit

/// Receives what the home-screen widget should show from the web app (js/widget.js) and reloads the widget.
/// Data goes into the shared App Group so the widget extension can read it.
@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetBridgePlugin"
    public let jsName = "WidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise)
    ]
    static let group = "group.com.slipmon.app"

    @objc func update(_ call: CAPPluginCall) {
        guard let d = UserDefaults(suiteName: WidgetBridgePlugin.group) else { call.reject("App Group not set up"); return }
        d.set(call.getString("name") ?? "Slipmon", forKey: "name")
        d.set(call.getString("spent") ?? "", forKey: "spent")
        d.set(call.getString("sub") ?? "", forKey: "sub")
        d.set(call.getString("mood") ?? "", forKey: "mood")
        if let img = call.getString("image"), let comma = img.firstIndex(of: ","),
           let data = Data(base64Encoded: String(img[img.index(after: comma)...])),
           let dir = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: WidgetBridgePlugin.group) {
            try? data.write(to: dir.appendingPathComponent("widget_mon.png"))
        }
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve(["ok": true])
    }
}
