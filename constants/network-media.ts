/** Logos + liens des 4 médias du réseau (menu, page « Médias du groupe »). */
export type NetworkMediaRow = {
  key: string;
  logo: number;
  url: string;
  specialWhiteBg?: boolean;
};

export const NETWORK_MEDIA_ROWS: NetworkMediaRow[] = [
  {
    key: "europeactu",
    logo: require("../assets/images/europe-actu-logo.png"),
    url: "https://www.europeactu.com/",
  },
  {
    key: "mondehebdo",
    logo: require("../assets/images/monde-hebdo-logo.png"),
    url: "https://www.mondehebdo.com/",
  },
  {
    key: "sportplus",
    logo: require("../assets/images/logo-sport-plus.png"),
    specialWhiteBg: true,
    url: "https://www.sportplusinter.fr/",
  },
  {
    key: "affairage",
    logo: require("../assets/images/logo-affairage3.png"),
    url: "https://www.affairage.ci/",
  },
];
