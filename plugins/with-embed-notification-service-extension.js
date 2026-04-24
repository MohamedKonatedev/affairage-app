const fs = require("fs");
const path = require("path");
const { withDangerousMod } = require("@expo/config-plugins");

const COPY_PHASE_ID = "E8372B1F2D4C3B5A69788762";
const BUILD_FILE_ID = "E8372B1F2D4C3B5A69788763";
const PROXY_ID = "E8372B1F2D4C3B5A69788761";
const DEP_ID = "E8372B1F2D4C3B5A69788764";

/** Référence dans buildPhases de la cible app (4 tabulations, pas la définition PBXCopyFilesBuildPhase). */
function mainTargetListsEmbedPhase(body) {
  return body.includes(
    `\t\t\t\t${COPY_PHASE_ID} /* Embed Foundation Extensions */,`
  );
}

function mainTargetListsNseDependency(body) {
  return body.includes(`\t\t\t\t${DEP_ID} /* PBXTargetDependency */,`);
}

/**
 * @bacons/apple-targets peut laisser la NSE hors du bundle : sans phase
 * « Embed Foundation Extensions », l’extension n’est pas dans PlugIns/ → pas d’images push.
 */
module.exports = function withEmbedNotificationServiceExtension(config) {
  return withDangerousMod(config, [
    "ios",
    async (cfg) => {
      const iosRoot = cfg.modRequest.platformProjectRoot;
      if (!iosRoot || !fs.existsSync(iosRoot)) {
        return cfg;
      }

      for (const ent of fs.readdirSync(iosRoot, { withFileTypes: true })) {
        if (!ent.isDirectory() || !ent.name.endsWith(".xcodeproj")) {
          continue;
        }
        const pbxPath = path.join(iosRoot, ent.name, "project.pbxproj");
        if (!fs.existsSync(pbxPath)) {
          continue;
        }

        let body = fs.readFileSync(pbxPath, "utf8");
        if (mainTargetListsEmbedPhase(body)) {
          continue;
        }

        const appexRef = body.match(/(\w{24}) \/\* AffairageNotificationService\.appex \*\//);
        const nseTarget = body.match(
          /(\w{24}) \/\* AffairageNotificationService \*\/ = \{\s*\n\t\t\tisa = PBXNativeTarget/m
        );
        if (!appexRef || !nseTarget) {
          console.warn(
            "[with-embed-notification-service-extension] AffairageNotificationService absent du pbxproj — rien à faire."
          );
          continue;
        }

        const fileRefId = appexRef[1];
        const targetId = nseTarget[1];

        const buildFileLine = `\t\t${BUILD_FILE_ID} /* AffairageNotificationService.appex in Embed Foundation Extensions */ = {isa = PBXBuildFile; fileRef = ${fileRefId} /* AffairageNotificationService.appex */; settings = {ATTRIBUTES = (CodeSignOnCopy, RemoveHeadersOnCopy, ); }; };\n`;

        if (!body.includes(BUILD_FILE_ID)) {
          body = body.replace(
            /(\/\* End PBXBuildFile section \*\/)/,
            `${buildFileLine}$1`
          );
        }

        const afterBuildFile = "/* End PBXBuildFile section */";
        const beforeFileRef = "/* Begin PBXFileReference section */";
        const idxEnd = body.indexOf(afterBuildFile);
        const idxFileRef = body.indexOf(beforeFileRef);
        if (idxEnd !== -1 && idxFileRef !== -1 && idxFileRef > idxEnd) {
          const between = body.slice(idxEnd + afterBuildFile.length, idxFileRef);
          if (!between.includes("/* Begin PBXContainerItemProxy section */")) {
            const block = `

/* Begin PBXContainerItemProxy section */
		${PROXY_ID} /* PBXContainerItemProxy */ = {
			isa = PBXContainerItemProxy;
			containerPortal = 83CBB9F71A601CBA00E9B192 /* Project object */;
			proxyType = 1;
			remoteGlobalIDString = ${targetId};
			remoteInfo = AffairageNotificationService;
		};
/* End PBXContainerItemProxy section */

/* Begin PBXCopyFilesBuildPhase section */
		${COPY_PHASE_ID} /* Embed Foundation Extensions */ = {
			isa = PBXCopyFilesBuildPhase;
			buildActionMask = 2147483647;
			dstPath = "";
			dstSubfolderSpec = 13;
			files = (
				${BUILD_FILE_ID} /* AffairageNotificationService.appex in Embed Foundation Extensions */,
			);
			name = "Embed Foundation Extensions";
			runOnlyForDeploymentPostprocessing = 0;
		};
/* End PBXCopyFilesBuildPhase section */

/* Begin PBXTargetDependency section */
		${DEP_ID} /* PBXTargetDependency */ = {
			isa = PBXTargetDependency;
			target = ${targetId} /* AffairageNotificationService */;
			targetProxy = ${PROXY_ID} /* PBXContainerItemProxy */;
		};
/* End PBXTargetDependency section */

`;
            body =
              body.slice(0, idxEnd + afterBuildFile.length) +
              block +
              body.slice(idxFileRef);
          }
        }

        const podsCopy = body.match(
          /(\t{4}\w{24} \/\* \[CP\] Copy Pods Resources \*\/,)\n(\t{3}\);\n\t{3}buildRules)/
        );
        if (podsCopy) {
          body = body.replace(
            podsCopy[0],
            `${podsCopy[1]}\n\t\t\t\t${COPY_PHASE_ID} /* Embed Foundation Extensions */,\n${podsCopy[2]}`
          );
        } else {
          const lastPhase = body.match(
            /(\t{4}\w{24} \/\*[^\n]+\*\/,)\n(\t{3}\);\n\t{3}buildRules = \(\n\t{3}\);\n\t{3}dependencies)/s
          );
          if (lastPhase && !mainTargetListsEmbedPhase(body)) {
            body = body.replace(
              lastPhase[0],
              `${lastPhase[1]}\n\t\t\t\t${COPY_PHASE_ID} /* Embed Foundation Extensions */,\n${lastPhase[2]}`
            );
          }
        }

        if (!mainTargetListsNseDependency(body)) {
          const depEmpty = body.match(
            /(\t{3}dependencies = \(\n)(\t{3}\);\n\t{3}name = Affairageci;)/
          );
          if (depEmpty) {
            body = body.replace(
              depEmpty[0],
              `${depEmpty[1]}\t\t\t\t${DEP_ID} /* PBXTargetDependency */,\n${depEmpty[2]}`
            );
          } else {
            const depBlock = body.match(
              /(\t{3}dependencies = \(\n(?:\t{4}[^\n]+\n)*)(\t{3}\);\n\t{3}name = Affairageci;)/
            );
            if (depBlock && !depBlock[0].includes(`${DEP_ID} /* PBXTargetDependency */`)) {
              body = body.replace(
                depBlock[0],
                `${depBlock[1]}\t\t\t\t${DEP_ID} /* PBXTargetDependency */,\n${depBlock[2]}`
              );
            }
          }
        }

        if (!mainTargetListsEmbedPhase(body)) {
          console.warn(
            "[with-embed-notification-service-extension] Impossible d’ajouter la phase d’embed (buildPhases) — ouvrez Xcode."
          );
          continue;
        }

        fs.writeFileSync(pbxPath, body);
        console.log(
          "[with-embed-notification-service-extension] Phase « Embed Foundation Extensions » reliée à la cible app :",
          pbxPath
        );
      }

      return cfg;
    },
  ]);
};
