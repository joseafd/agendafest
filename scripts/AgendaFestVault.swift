import Security

@objc(AgendaFestVault)
public final class AgendaFestVault: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AgendaFestVault"
    public let jsName = "AgendaFestVault"
    public let pluginMethods: [CAPPluginMethod] = ["read","write","clear"].map {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }

    private let query: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "com.agendafest.app.piloto.session",
        kSecAttrAccount as String: "current",
        kSecAttrSynchronizable as String: false
    ]

    // Keychain entries can survive uninstall. Discard any prior installation's session.
    private func ready() -> Bool {
        let marker = "af.vault.initialized"
        if UserDefaults.standard.bool(forKey: marker) { return true }
        let status = SecItemDelete(query as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else { return false }
        UserDefaults.standard.set(true, forKey: marker)
        return true
    }

    @objc func read(_ call: CAPPluginCall) {
        guard ready() else { call.reject("Session unavailable"); return }
        var request = query
        request[kSecReturnData as String] = true
        var item: CFTypeRef?
        let status = SecItemCopyMatching(request as CFDictionary, &item)
        if status == errSecItemNotFound { call.resolve([:]); return }
        guard status == errSecSuccess, let bytes = item as? Data,
              let value = String(data: bytes, encoding: .utf8) else {
            call.reject("Session read failed")
            return
        }
        call.resolve(["value": value])
    }

    @objc func write(_ call: CAPPluginCall) {
        guard ready(), let value = call.getString("value"), !value.isEmpty else {
            call.reject("Session unavailable")
            return
        }
        let changes: [String: Any] = [
            kSecValueData as String: Data(value.utf8),
            kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        ]
        var status = SecItemUpdate(query as CFDictionary, changes as CFDictionary)
        if status == errSecItemNotFound {
            let item = query.merging(changes) { _, new in new }
            status = SecItemAdd(item as CFDictionary, nil)
        }
        guard status == errSecSuccess else { call.reject("Session write failed"); return }
        call.resolve()
    }

    @objc func clear(_ call: CAPPluginCall) {
        let status = SecItemDelete(query as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else {
            call.reject("Session clear failed")
            return
        }
        call.resolve()
    }
}

final class AgendaFestController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(AgendaFestVault())
    }
}
