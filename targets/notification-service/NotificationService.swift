import UserNotifications

/// Downloads the image from Expo push `richContent.image` (https) and attaches it for the lock-screen thumbnail.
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

    guard let imageURLString = Self.extractImageURL(from: request.content.userInfo),
          let imageURL = URL(string: imageURLString),
          imageURL.scheme?.lowercased() == "https"
    else {
      contentHandler(best)
      return
    }

    let session = URLSession(configuration: .ephemeral)
    let task = session.downloadTask(with: imageURL) { [weak self] location, _, _ in
      guard let self = self, let best = self.bestAttemptContent else {
        contentHandler(request.content)
        return
      }
      defer { contentHandler(best) }

      guard let location = location else { return }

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
        try FileManager.default.copyItem(at: location, to: dest)
        let attachment = try UNNotificationAttachment(
          identifier: "featured",
          url: dest,
          options: nil
        )
        best.attachments = [attachment]
      } catch {
        // Text-only notification is fine
      }
    }
    task.resume()
  }

  override func serviceExtensionTimeWillExpire() {
    if let contentHandler = contentHandler, let bestAttemptContent = bestAttemptContent {
      contentHandler(bestAttemptContent)
    }
  }

  private static func extractImageURL(from userInfo: [AnyHashable: Any]) -> String? {
    if let rich = userInfo["richContent"] as? [String: Any],
       let img = rich["image"] as? String,
       !img.isEmpty
    {
      return img
    }
    if let data = userInfo["data"] as? [String: Any],
       let img = data["imageUrl"] as? String,
       !img.isEmpty
    {
      return img
    }
    if let dataStr = userInfo["data"] as? String,
       let bytes = dataStr.data(using: .utf8),
       let obj = try? JSONSerialization.jsonObject(with: bytes) as? [String: Any],
       let img = obj["imageUrl"] as? String,
       !img.isEmpty
    {
      return img
    }
    if let img = userInfo["imageUrl"] as? String, !img.isEmpty {
      return img
    }
    return nil
  }
}
