import UIKit
import Capacitor

/// Registers app-local plugins. Set this as the custom class of the Bridge View Controller in Main.storyboard.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(WidgetBridgePlugin())
    }
}
