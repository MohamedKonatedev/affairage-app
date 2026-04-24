/**
 * Contenu slide « Cookies » du welcome (accordéons).
 */

export type CookieWelcomeBlock =
  | { type: "p"; text: string }
  | { type: "sub"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "mail"; address: string };

export type CookieWelcomeSection = {
  id: string;
  title: string;
  blocks: CookieWelcomeBlock[];
};

export const COOKIE_WELCOME_SECTIONS: CookieWelcomeSection[] = [
  {
    id: "intro",
    title: "Cookies & expérience utilisateur",
    blocks: [
      {
        type: "p",
        text: "Nous utilisons des cookies pour vous offrir une navigation fluide, sécurisée et adaptée à vos préférences.",
      },
    ],
  },
  {
    id: "what",
    title: "Qu’est-ce qu’un cookie ?",
    blocks: [
      {
        type: "p",
        text: "Un cookie est un fichier stocké sur votre appareil permettant de mémoriser certaines informations afin d’améliorer votre expérience.",
      },
    ],
  },
  {
    id: "why",
    title: "Pourquoi utilisons-nous des cookies ?",
    blocks: [
      { type: "p", text: "Les cookies nous permettent de :" },
      {
        type: "ul",
        items: [
          "assurer le bon fonctionnement de l’application",
          "mesurer l’audience",
          "personnaliser les contenus",
          "proposer des publicités adaptées",
        ],
      },
    ],
  },
  {
    id: "choices",
    title: "Vos choix",
    blocks: [
      {
        type: "p",
        text: "Vous pouvez à tout moment modifier vos préférences depuis les paramètres de l’application.",
      },
    ],
  },
  {
    id: "third",
    title: "Cookies tiers",
    blocks: [
      {
        type: "p",
        text: "Certains services externes (Google, Meta, etc.) peuvent utiliser leurs propres cookies indépendamment de notre contrôle.",
      },
    ],
  },
  {
    id: "retention",
    title: "Durée de conservation",
    blocks: [
      {
        type: "p",
        text: "Les cookies sont conservés pour une durée maximale de 12 mois.",
      },
    ],
  },
  {
    id: "rights",
    title: "Vos droits",
    blocks: [
      {
        type: "p",
        text: "Vous pouvez demander l’accès, la suppression ou la limitation des données collectées.",
      },
      { type: "p", text: "Contact :" },
      { type: "mail", address: "confidentialite@affairage.ci" },
    ],
  },
  {
    id: "update",
    title: "Mise à jour",
    blocks: [
      {
        type: "p",
        text: "Cette politique peut être mise à jour à tout moment.",
      },
    ],
  },
];
