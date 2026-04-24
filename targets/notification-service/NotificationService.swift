import UserNotifications
import UniformTypeIdentifiers

/// Télécharge l’image (Expo: `richContent.image`, clés `data`, etc.) et l’attache à la bannière iOS.
class NotificationService: UNNotificationServiceExtension {
  var contentHandler: ((UNNotificationContent) -> Void)?
  var bestAttemptContent: UNMutableNotificationContent?

  override func didReceive(
    _ request: UNNotificationRequest,
    withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void
  ) {
    self.contentHandler = contentHandler

    guard let best = request.content.mutableCopy() as? UNMutableNotificationContent else {
      contentHandler(request.content)
      return
    }
    bestAttemptContent = best

    let userInfo = request.content.userInfo

    guard let imageURLString = Self.extractImageURL(from: userInfo),
          let imageURL = URL(string: imageURLString),
          imageURL.scheme?.lowercased() == "https"
    else {
      contentHandler(best)
      return
    }

    var req = URLRequest(url: imageURL, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 25)
    req.setValue(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
      forHTTPHeaderField: "User-Agent"
    )
    req.setValue("image/avif,image/webp,image/apng,image/*,*/*;q=0.8", forHTTPHeaderField: "Accept")
    if let host = imageURL.host {
      let origin = "https://\(host)"
      req.setValue(origin + "/", forHTTPHeaderField: "Referer")
    }
    let session = URLSession(configuration: .ephemeral)
    let task = session.dataTask(with: req) { [weak self] data, response, err in
      guard let self = self, let best = self.bestAttemptContent else {
        contentHandler(request.content)
        return
      }
      defer { contentHandler(best) }

      if err != nil {
        return
      }
      if let http = response as? HTTPURLResponse, !(200...299).contains(http.statusCode) {
        return
      }
      guard let data = data, !data.isEmpty else {
        return
      }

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
      } catch {}
    }
    task.resume()
  }

  override func serviceExtensionTimeWillExpire() {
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
    // Remote pushes: Expo’s native serializer maps `userInfo["body"]` to JS `content.data` (EXNotificationSerializer).
    if let body = userInfo["body"] as? [String: Any] {
      for key in imageKeys {
        if let img = body[key] as? String, isHTTPSImageURL(img) { return img }
      }
      if let rich = body["richContent"] as? [String: Any],
         let img = rich["image"] as? String, isHTTPSImageURL(img) { return img }
      if let nested = body["data"] as? [String: Any] {
        for key in imageKeys {
          if let img = nested[key] as? String, isHTTPSImageURL(img) { return img }
        }
      }
    }
    if let bodyStr = userInfo["body"] as? String,
       let data = bodyStr.data(using: .utf8),
       let obj = try? JSONSerialization.jsonObject(with: data),
       let d = obj as? [String: Any] {
      for key in imageKeys {
        if let img = d[key] as? String, isHTTPSImageURL(img) { return img }
      }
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
    guard let url = URL(string: t), url.scheme?.lowercased() == "https" else { return false }
    // path exclut query/fragment : ex. …/file.webp?width=800 → extension webp
    let path = url.path.lowercased()
    if path.contains("/wp-content/uploads/") { return true }
    let ext = (path as NSString).pathExtension
    switch ext {
    case "jpg", "jpeg", "png", "webp":
      return true
    case "gif", "heic", "heif":
      return true
    default:
      return false
    }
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
