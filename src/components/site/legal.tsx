"use client";

import { REPO_URL } from "@/components/site/chrome";
import { useScene } from "@/hooks/use-scene";
import { FREE_UPLOADS_PER_DAY, formatPrice, PRO_PRICE_CENTS } from "@/lib/game/plans";
import { useI18n } from "@/lib/i18n/provider";

type Section = { title: string; body: string[] };

function terms(locale: "fr" | "en"): { title: string; sections: Section[] } {
  const price = formatPrice(PRO_PRICE_CENTS, locale);
  return locale === "fr"
    ? {
        title: "Conditions d'utilisation",
        sections: [
          {
            title: "Le service",
            body: [
              "DeckDive transforme des présentations PowerPoint en quiz chronométrés, et propose une plongée du jour de culture générale.",
              `Avec un compte gratuit, tu peux importer ${FREE_UPLOADS_PER_DAY} fichiers PowerPoint par jour : une plongée sur 3 présentations en compte 3. Le jour change à minuit, heure de Paris. Les packs de départ, les revanches, rejoindre la salle de quelqu'un et la plongée du jour ne comptent pas.`,
            ],
          },
          {
            title: "Pro",
            body: [
              `Pro coûte ${price} par mois, payé par carte via Stripe, et se renouvelle chaque mois jusqu'à ce que tu l'annules depuis ton compte. L'annulation prend effet à la fin du mois payé.`,
              "Pro lève la limite quotidienne d'imports. Pour garder le service abordable, les plongées écrites par l'IA sont soumises à un usage raisonnable : au-delà, les questions sont écrites hors ligne.",
            ],
          },
          {
            title: "Ce que tu envoies",
            body: [
              "Tu gardes tes droits sur tes présentations. Tu nous autorises seulement à en lire le texte pour écrire les questions.",
              "N'envoie pas de contenu que tu n'as pas le droit de partager. Les noms et messages du chat doivent rester corrects : une salle peut être fermée en cas d'abus.",
            ],
          },
          {
            title: "Sans garantie",
            body: [
              "Les questions sont écrites automatiquement et peuvent contenir des erreurs. DeckDive est fourni tel quel, sans garantie de disponibilité.",
            ],
          },
        ],
      }
    : {
        title: "Terms of use",
        sections: [
          {
            title: "The service",
            body: [
              "DeckDive turns PowerPoint decks into timed quizzes, and runs a general-knowledge Daily Dive.",
              `A free account can upload ${FREE_UPLOADS_PER_DAY} PowerPoint files a day: a dive on 3 decks uses 3. The day turns at midnight, Paris time. Starter packs, rematches, joining someone's room and the Daily Dive do not count.`,
            ],
          },
          {
            title: "Pro",
            body: [
              `Pro costs ${price} a month, paid by card through Stripe, and renews every month until you cancel it from your account. Cancelling takes effect at the end of the paid month.`,
              "Pro lifts the daily upload limit. To keep the service affordable, AI-written dives are subject to fair use: past it, questions are written offline.",
            ],
          },
          {
            title: "What you upload",
            body: [
              "You keep your rights to your decks. You only allow us to read their text to write the questions.",
              "Do not upload content you have no right to share. Keep names and chat messages civil: a room may be closed for abuse.",
            ],
          },
          {
            title: "No warranty",
            body: [
              "Questions are written automatically and may contain mistakes. DeckDive is provided as is, with no guarantee of availability.",
            ],
          },
        ],
      };
}

function privacy(locale: "fr" | "en"): { title: string; sections: Section[] } {
  return locale === "fr"
    ? {
        title: "Confidentialité",
        sections: [
          {
            title: "Ce que nous gardons",
            body: [
              "Ton adresse email, et ton nom et identifiant Google ou Microsoft si tu te connectes avec l'un d'eux. Les sessions de connexion sont gardées sous forme de hachage.",
              "Si tu as un compte : la dernière adresse IP depuis laquelle tu t'es connecté, avec la ville et le pays approximatifs qu'en déduit notre hébergeur. Elle sert à la sécurité et à la lutte contre les abus, est remplacée à chaque visite, n'est visible que par l'administrateur du site et disparaît avec ton compte.",
              "Tes plongées : le pseudo et la créature choisis, tes réponses et tes scores. Les salles sont supprimées après 7 jours.",
              "Ton fichier PowerPoint n'est jamais envoyé : il est lu dans ton navigateur, et seul son texte part au serveur.",
            ],
          },
          {
            title: "Avec qui",
            body: [
              "Le texte des slides est envoyé à un modèle d'IA (Groq) pour écrire les questions. Les emails de connexion partent via Resend. Les paiements passent par Stripe, qui garde ta carte : nous ne la voyons jamais.",
              "L'hébergement est assuré par Vercel et la base de données par Neon. Nous ne vendons aucune donnée et n'affichons aucune publicité.",
            ],
          },
          {
            title: "Tes droits",
            body: [
              "Tu peux demander à consulter ou supprimer ton compte et tes données en ouvrant une demande sur le dépôt GitHub du projet.",
            ],
          },
        ],
      }
    : {
        title: "Privacy",
        sections: [
          {
            title: "What we keep",
            body: [
              "Your email address, and your Google or Microsoft name and id if you sign in with one of them. Sign-in sessions are stored hashed.",
              "If you have an account: the last IP address you connected from, with the approximate city and country our host derives from it. It is used for security and against abuse, replaced on every visit, visible only to the site's administrator, and deleted with your account.",
              "Your dives: the nickname and creature you chose, your answers and your scores. Rooms are deleted after 7 days.",
              "Your PowerPoint file is never uploaded: it is read in your browser, and only its text goes to the server.",
            ],
          },
          {
            title: "Who else sees it",
            body: [
              "Slide text is sent to an AI model (Groq) to write the questions. Sign-in emails go through Resend. Payments go through Stripe, which keeps your card: we never see it.",
              "Hosting is by Vercel and the database by Neon. We sell no data and show no ads.",
            ],
          },
          {
            title: "Your rights",
            body: ["You can ask to see or delete your account and data by opening a request on the project's GitHub repository."],
          },
        ],
      };
}

export function LegalPage({ kind }: { kind: "terms" | "privacy" }) {
  const { locale } = useI18n();
  useScene({ waterline: "-45vh", depth: 0.12, reef: true });
  const page = kind === "terms" ? terms(locale) : privacy(locale);
  return (
    <article className="mx-auto flex w-full max-w-[720px] flex-col gap-6 px-4 pt-16 pb-16">
      <h1 className="glitch glitch-sm text-center text-5xl tracking-[0.06em] uppercase">{page.title}</h1>
      {page.sections.map((section) => (
        <section key={section.title} className="panel flex flex-col gap-3 p-5">
          <h2 className="pane-title">{section.title}</h2>
          {section.body.map((paragraph) => (
            <p key={paragraph} className="font-display text-lg leading-snug text-foam/90">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
      <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="text-center font-display text-lg text-lumen">
        github.com/Koyorin-oz/Deck-Dive
      </a>
    </article>
  );
}
