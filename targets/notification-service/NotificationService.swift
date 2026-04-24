import UserNotifications
import UniformTypeIdentifiers
import os.log

/// Télécharge l’image (Expo: `richContent.image`, clés `data`, etc.) et l’attache à la bannière iOS.
class NotificationService: UNNotificationServiceExtension {
  var contentHandler: ((UNNotificationContent) -> Void)?
  var bestAttemptContent: UNMutableNotificationContent?

  private static let diagLog = OSLog(subsystem: "com.mohamedkonate1.affairageapp", category: "NSE-diag")

  override func didReceive(
    _ request: UNNotificationRequest,
    withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void
  ) {
    self.contentHandler = contentHandler
    os_log("NSE_ENTRY didReceive (extension running)", log: Self.diagLog, type: .info)

    guard let best = request.content.mutableCopy() as? UNMutableNotificationContent else {
      contentHandler(request.content)
      return
    }
    bestAttemptContent = best

    let userInfo = request.content.userInfo
    let keys = userInfo.keys.map { String(describing: $0) }.sorted().joined(separator: ",")
    os_log("NSE_USERINFO keys: %{public}@", log: Self.diagLog, type: .info, keys)

    guard let imageURLString = Self.extractImageURL(from: userInfo),
          let imageURL = URL(string: imageURLString),
          imageURL.scheme?.lowercased() == "https"
    else {
      os_log("NSE_FAIL no extractable image URL (case 2 candidate)", log: Self.diagLog, type: .error)
      contentHandler(best)
      return
    }
    os_log("NSE_OK extracted url: %{public}@", log: Self.diagLog, type: .info, imageURLString)

    var req = URLRequest(url: imageURL, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 25)
    req.setValue(
      "Mozilla/5.0 (iOS) AppleWebKit/605.1.15 AffairageNotificationService/1.0",
      forHTTPHeaderField: "User-Agent"
    )
    let session = URLSession(configuration: .ephemeral)
    let task = session.dataTask(with: req) { [weak self] data, response, err in
      guard let self = self, let best = self.bestAttemptContent else {
        contentHandler(request.content)
        return
      }
      defer { contentHandler(best) }

      if let e = err {
        os_log("%{public}@", log: Self.diagLog, type: .error, "NSE_FAIL download: \(String(describing: e)) (case 3 candidate)")
        return
      }
      let code = (response as? HTTPURLResponse)?.statusCode ?? -1
      let size = data?.count ?? 0
      if let http = response as? HTTPURLResponse, !(200...299).contains(http.statusCode) {
        os_log("%{public}@", log: Self.diagLog, type: .error, "NSE_FAIL HTTP status=\(code) bytes=\(size) (case 3 candidate)")
        return
      }
      guard let data = data, !data.isEmpty else {
        os_log("%{public}@", log: Self.diagLog, type: .error, "NSE_FAIL empty body HTTP status=\(code) (case 3 candidate)")
        return
      }
      os_log("%{public}@", log: Self.diagLog, type: .info, "NSE_OK HTTP status=\(code) bytes=\(size)")

      let ext = imageURL.pathExtension.lowercased()
      let suffix: String
      switch ext {
      case "png", "jpg", "jpeg", "gif", "webp", "heic", "heif":
        suffix = ext == "jpeg" ? "jpg" : ext
      default:
        suffix = "jpg"
      }

      let dest = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + "." + suffix)
      do {
        try? FileManager.default.removeItem(at: dest)
        try data.write(to: dest)
        var opts: [AnyHashable: Any]? = nil
        if #available(iOS 14.0, *) {
          if suffix == "jpg" || suffix == "jpeg" {
            opts = [UNNotificationAttachmentOptionsTypeHintKey: UTType.jpeg.identifier]
          } else if suffix == "png" {
            opts = [UNNotificationAttachmentOptionsTypeHintKey: UTType.png.identifier]
          } else if suffix == "webp" {
            opts = [UNNotificationAttachmentOptionsTypeHintKey: "public.webp"]
          }
        }
        let attachment = try UNNotificationAttachment(
          identifier: "featured",
          url: dest,
          options: opts
        )
        best.attachments = [attachment]
        os_log("NSE_OK attachment set (case 1–2 ruled out; if UI still no image, system UI / payload)", log: Self.diagLog, type: .info)
      } catch {
        os_log("%{public}@", log: Self.diagLog, type: .error, "NSE_FAIL UNNotificationAttachment: \(String(describing: error)) (case 3 candidate)")
      }
    }
    task.resume()
  }

  override func serviceExtensionTimeWillExpire() {
    os_log("NSE_TIME_EXPIRE (case 3 candidate if no OK attachment before)", log: Self.diagLog, type: .fault)
    if let contentHandler = contentHandler, let bestAttemptContent = bestAttemptContent {
      contentHandler(bestAttemptContent)
    }
  }

  private static func extractImageURL(from userInfo: [AnyHashable: Any]) -> String? {
    if let direct = firstHTTPSImageString(in: userInfo) {
      return direct
    }
    return deepFindImageURL(in: userInfo)
  }

  private static let imageKeys: [String] = [
    "image", "imageUrl", "image_url", "mediaUrl", "media-url", "media_url", "picture", "img",
  ]

  /// Clés explicites (Expo, FCM, alias).
  private static func firstHTTPSImageString(in userInfo: [AnyHashable: Any]) -> String? {
    for key in imageKeys {
      if let img = userInfo[key] as? String, isHTTPSImageURL(img) { return img }
    }
    if let rich = userInfo["richContent"] as? [String: Any],
       let img = rich["image"] as? String, isHTTPSImageURL(img) {
      return img
    }
    if let data = userInfo["data"] as? [String: Any] {
      for key in imageKeys {
        if let img = data[key] as? String, isHTTPSImageURL(img) { return img }
      }
    }
    if let dataStr = userInfo["data"] as? String,
       let bytes = dataStr.data(using: .utf8),
       let obj = try? JSONSerialization.jsonObject(with: bytes) {
      if let d = obj as? [String: Any] {
        for key in imageKeys {
          if let img = d[key] as? String, isHTTPSImageURL(img) { return img }
        }
      }
    }
    if let body = userInfo["body"] as? [String: Any],
       let rich = body["richContent"] as? [String: Any],
       let img = rich["image"] as? String, isHTTPSImageURL(img) {
      return img
    }
    if let aps = userInfo["aps"] as? [String: Any] {
      var any: [AnyHashable: Any] = [:]
      for (k, v) in aps { any[AnyHashable(k)] = v }
      if let u = firstHTTPSImageString(in: any) { return u }
    }
    return nil
  }

  private static func isHTTPSImageURL(_ s: String) -> Bool {
    let t = s.trimmingCharacters(in: .whitespacesAndNewlines)
    guard t.hasPrefix("https://") else { return false }
    let lower = t.lowercased()
    if lower.contains("/wp-content/uploads/") { return true }
    if lower.hasSuffix(".jpg") || lower.hasSuffix(".jpeg") { return true }
    if lower.hasSuffix(".png") || lower.hasSuffix(".gif") { return true }
    if lower.hasSuffix(".webp") { return true }
    if lower.hasSuffix(".heic") || lower.hasSuffix(".heif") { return true }
    return false
  }

  /// Dernière ressort : toute string https dans le payload.
  private static func deepFindImageURL(in value: Any) -> String? {
    if let s = value as? String, isHTTPSImageURL(s) { return s }
    if let d = value as? [String: Any] {
      for (_, v) in d {
        if let u = deepFindImageURL(in: v) { return u }
      }
    }
    if let d = value as? [AnyHashable: Any] {
      for (_, v) in d {
        if let u = deepFindImageURL(in: v) { return u }
      }
    }
    if let arr = value as? [Any] {
      for v in arr {
        if let u = deepFindImageURL(in: v) { return u }
      }
    }
    return nil
  }
}
