const fs = require("fs");
const path = require("path");
const { withDangerousMod } = require("@expo/config-plugins");

/**
 * CocoaPods (xcodeproj 1.27.0 sur rubygems) ne mappe pas objectVersion 70 (Xcode 16),
 * ce qui casse `pod install` (EAS Build inclus). 60 est reconnu et suffit pour CocoaPods.
 */
module.exports = function withXcodeObjectVersionForCocoaPods(config) {
  return withDangerousMod(config, [
    "ios",
    async (cfg) => {
      const iosRoot = cfg.modRequest.platformProjectRoot;
      if (!iosRoot || !fs.existsSync(iosRoot)) {
        return cfg;
      }
      const dirents = fs.readdirSync(iosRoot, { withFileTypes: true });
      for (const ent of dirents) {
        if (!ent.isDirectory() || !ent.name.endsWith(".xcodeproj")) {
          continue;
        }
        const pbx = path.join(iosRoot, ent.name, "project.pbxproj");
        if (!fs.existsSync(pbx)) {
          continue;
        }
        let body = fs.readFileSync(pbx, "utf8");
        if (!body.includes("objectVersion = 70")) {
          continue;
        }
        body = body.replace(/objectVersion = 70;/g, "objectVersion = 60;");
        fs.writeFileSync(pbx, body);
      }
      return cfg;
    },
  ]);
}
