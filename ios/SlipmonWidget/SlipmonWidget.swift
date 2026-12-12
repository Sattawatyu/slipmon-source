import WidgetKit
import SwiftUI

// Home-screen widget for Slipmon (WidgetKit). Add as a "Widget Extension" target named SlipmonWidget,
// give it and the App target the App Group "group.com.slipmon.app".
private let group = "group.com.slipmon.app"

struct MonEntry: TimelineEntry {
    let date: Date
    let name: String, spent: String, sub: String, mood: String
    let image: UIImage?
}

struct Provider: TimelineProvider {
    func read() -> MonEntry {
        let d = UserDefaults(suiteName: group)
        var img: UIImage? = nil
        if let dir = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) {
            img = UIImage(contentsOfFile: dir.appendingPathComponent("widget_mon.png").path)
        }
        return MonEntry(date: Date(),
                        name: d?.string(forKey: "name") ?? "Slipmon",
                        spent: d?.string(forKey: "spent") ?? "เปิดแอปเพื่อเริ่มจด",
                        sub: d?.string(forKey: "sub") ?? "สแกนสลิปเลี้ยงน้อง",
                        mood: d?.string(forKey: "mood") ?? "",
                        image: img)
    }
    func placeholder(in context: Context) -> MonEntry {
        MonEntry(date: Date(), name: "Slipmon", spent: "วันนี้ใช้ 0 บาท", sub: "สแกนสลิปเลี้ยงน้อง", mood: "", image: nil)
    }
    func getSnapshot(in context: Context, completion: @escaping (MonEntry) -> Void) { completion(read()) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<MonEntry>) -> Void) {
        completion(Timeline(entries: [read()], policy: .after(Date().addingTimeInterval(3600))))
    }
}

struct SlipmonWidgetView: View {
    var entry: MonEntry
    var body: some View {
        HStack(spacing: 10) {
            Group {
                if let img = entry.image { Image(uiImage: img).resizable().scaledToFit() }
                else { Text("🥚").font(.system(size: 44)) }
            }
            .frame(width: 76, height: 76)
            VStack(alignment: .leading, spacing: 2) {
                Text(entry.name).font(.headline).foregroundColor(Color(red: 0.23, green: 0.16, blue: 0.29)).lineLimit(1)
                Text(entry.spent).font(.title3.bold()).foregroundColor(Color(red: 0.89, green: 0.27, blue: 0.44)).lineLimit(1).minimumScaleFactor(0.7)
                Text(entry.sub).font(.caption).foregroundColor(Color(red: 0.42, green: 0.35, blue: 0.5)).lineLimit(2)
                if !entry.mood.isEmpty { Text(entry.mood).font(.caption2).foregroundColor(Color(red: 0.48, green: 0.3, blue: 1)).lineLimit(1) }
            }
            Spacer(minLength: 0)
        }
        .containerBackground(for: .widget) {
            LinearGradient(colors: [Color(red: 0.95, green: 0.91, blue: 1), Color(red: 1, green: 0.9, blue: 0.95), Color(red: 0.89, green: 0.95, blue: 1)],
                           startPoint: .topLeading, endPoint: .bottomTrailing)
        }
    }
}

@main
struct SlipmonWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SlipmonWidget", provider: Provider()) { SlipmonWidgetView(entry: $0) }
            .configurationDisplayName("Slipmon")
            .description("น้องมอนกับยอดใช้วันนี้")
            .supportedFamilies([.systemMedium, .systemSmall])
    }
}
