// Included only in the temporary CI simulator target.
#if targetEnvironment(simulator)
extension AgendaFestController {
    func probe(_ injected: Bool = false) {
        DispatchQueue.main.asyncAfter(deadline: .now()+0.5) { [weak self] in
            guard let self = self, let web = self.webView else { return }
            web.evaluateJavaScript("window.afSmoke || (document.querySelector('#root button') ? 'ready' : '')") { result, _ in
                let state = result as? String ?? ""
                if state == "ready" && !injected {
                    let script = String(data: Data(base64Encoded: "__SMOKE__")!, encoding: .utf8)!
                    web.evaluateJavaScript(script, completionHandler: nil)
                    self.probe(true)
                } else if state == "passed" || state.hasPrefix("failed-") {
                    let file = URL(fileURLWithPath: NSHomeDirectory()).appendingPathComponent("Documents/smoke.txt")
                    try? state.write(to: file, atomically: true, encoding: .utf8)
                } else {
                    self.probe(injected)
                }
            }
        }
    }
}
#endif
