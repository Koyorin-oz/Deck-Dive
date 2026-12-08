import type { DeckInfo, Question } from "@/lib/game/types";
import { shapeQuestion, shuffleOptions } from "./shape";

/**
 * A hand-written deck, so anyone can try a dive without a PowerPoint at hand.
 * The first option of each item is the right one; options are shuffled per room.
 */

type Lang = "fr" | "en";

interface SampleItem {
  slide: number;
  fr: { prompt: string; options: string[]; explanation: string };
  en: { prompt: string; options: string[]; explanation: string };
  /** For true/false items, where the options keep their order. */
  answer?: number;
}

const DECK: Record<Lang, DeckInfo> = {
  fr: { name: "Introduction au Machine Learning", slides: 24 },
  en: { name: "Introduction to Machine Learning", slides: 24 },
};

const ITEMS: SampleItem[] = [
  {
    slide: 3,
    fr: {
      prompt: "Qu'est-ce qui caractérise l'apprentissage supervisé ?",
      options: [
        "Le modèle apprend à partir d'exemples étiquetés",
        "Le modèle découvre seul des groupes dans les données",
        "Le modèle apprend par essais et récompenses",
        "Le modèle n'utilise aucune donnée d'entraînement",
      ],
      explanation:
        "En supervisé, chaque exemple d'entraînement est fourni avec la réponse attendue (son étiquette), et le modèle apprend à la prédire.",
    },
    en: {
      prompt: "What defines supervised learning?",
      options: [
        "The model learns from labelled examples",
        "The model finds groups in the data on its own",
        "The model learns through trial and reward",
        "The model uses no training data at all",
      ],
      explanation:
        "In supervised learning every training example comes with the expected answer (its label), and the model learns to predict it.",
    },
  },
  {
    slide: 4,
    fr: {
      prompt: "Prédire le prix d'un appartement à partir de sa surface est un problème de…",
      options: ["Régression", "Classification", "Clustering", "Réduction de dimension"],
      explanation:
        "La cible est une valeur numérique continue (un prix) : c'est de la régression. La classification prédit une catégorie.",
    },
    en: {
      prompt: "Predicting the price of a flat from its floor area is a problem of…",
      options: ["Regression", "Classification", "Clustering", "Dimensionality reduction"],
      explanation:
        "The target is a continuous number (a price), which makes it regression. Classification predicts a category.",
    },
  },
  {
    slide: 6,
    fr: {
      prompt: "À quoi sert le jeu de validation ?",
      options: [
        "À régler les hyperparamètres et comparer les modèles",
        "À ajuster les poids du modèle",
        "À mesurer la performance finale, une seule fois",
        "À augmenter la taille du jeu d'entraînement",
      ],
      explanation:
        "On entraîne sur le jeu d'entraînement, on choisit les hyperparamètres sur la validation, et on garde le test pour l'évaluation finale.",
    },
    en: {
      prompt: "What is the validation set for?",
      options: [
        "Tuning hyperparameters and comparing models",
        "Fitting the model's weights",
        "Measuring final performance, once",
        "Making the training set larger",
      ],
      explanation:
        "You fit on the training set, choose hyperparameters on the validation set, and keep the test set for the final evaluation.",
    },
  },
  {
    slide: 7,
    answer: 1,
    fr: {
      prompt: "Vrai ou faux ? On peut utiliser le jeu de test pour choisir les hyperparamètres.",
      options: ["Vrai", "Faux"],
      explanation:
        "Faux : si le test sert à faire des choix, il ne mesure plus la performance sur des données jamais vues. C'est le rôle du jeu de validation.",
    },
    en: {
      prompt: "True or false? The test set can be used to choose hyperparameters.",
      options: ["True", "False"],
      explanation:
        "False: once the test set guides a choice, it no longer measures performance on unseen data. That job belongs to the validation set.",
    },
  },
  {
    slide: 9,
    fr: {
      prompt: "Un modèle excellent à l'entraînement mais mauvais sur de nouvelles données souffre de…",
      options: ["Sur-apprentissage", "Sous-apprentissage", "Biais élevé", "Fuite de gradient"],
      explanation:
        "Le sur-apprentissage (overfitting) : le modèle a mémorisé le bruit du jeu d'entraînement au lieu d'apprendre la règle générale.",
    },
    en: {
      prompt: "A model that is excellent on training data but poor on new data suffers from…",
      options: ["Overfitting", "Underfitting", "High bias", "Vanishing gradients"],
      explanation:
        "Overfitting: the model memorised the noise of the training set instead of learning the general rule.",
    },
  },
  {
    slide: 10,
    fr: {
      prompt: "Un modèle trop simple pour capturer la structure des données a…",
      options: ["Un biais élevé", "Une variance élevée", "Trop de paramètres", "Un taux d'apprentissage trop grand"],
      explanation:
        "Un modèle trop simple sous-apprend : son erreur vient du biais, c'est-à-dire d'hypothèses trop fortes sur la forme de la solution.",
    },
    en: {
      prompt: "A model too simple to capture the structure of the data has…",
      options: ["High bias", "High variance", "Too many parameters", "Too large a learning rate"],
      explanation:
        "A model that is too simple underfits: its error comes from bias, meaning assumptions about the solution that are too strong.",
    },
  },
  {
    slide: 11,
    fr: {
      prompt: "Quel est le but de la régularisation L2 ?",
      options: [
        "Pénaliser les grands poids pour limiter le sur-apprentissage",
        "Accélérer le calcul du gradient",
        "Augmenter le nombre de paramètres du modèle",
        "Normaliser les données d'entrée",
      ],
      explanation:
        "La régularisation L2 ajoute à la perte la somme des carrés des poids : le modèle est poussé vers des solutions plus simples, qui généralisent mieux.",
    },
    en: {
      prompt: "What is L2 regularisation for?",
      options: [
        "Penalising large weights to limit overfitting",
        "Speeding up the gradient computation",
        "Increasing the model's parameter count",
        "Normalising the input data",
      ],
      explanation:
        "L2 regularisation adds the sum of squared weights to the loss, pushing the model towards simpler solutions that generalise better.",
    },
  },
  {
    slide: 13,
    fr: {
      prompt: "En descente de gradient, que risque-t-on avec un taux d'apprentissage trop élevé ?",
      options: [
        "La perte oscille ou diverge",
        "L'entraînement devient très lent mais stable",
        "Le modèle sous-apprend toujours",
        "Les données sont mélangées trop souvent",
      ],
      explanation:
        "Des pas trop grands font dépasser le minimum à chaque mise à jour : la perte oscille, voire augmente. Un taux trop faible, lui, ralentit la convergence.",
    },
    en: {
      prompt: "In gradient descent, what is the risk of a learning rate that is too high?",
      options: [
        "The loss oscillates or diverges",
        "Training becomes very slow but stable",
        "The model always underfits",
        "The data gets shuffled too often",
      ],
      explanation:
        "Steps that are too large overshoot the minimum at every update, so the loss oscillates or even grows. A rate that is too low slows convergence instead.",
    },
  },
  {
    slide: 14,
    fr: {
      prompt: "Qu'est-ce qu'une époque (epoch) ?",
      options: [
        "Un passage complet sur tout le jeu d'entraînement",
        "Une seule mise à jour des poids",
        "Le nombre d'exemples dans un lot",
        "Une évaluation sur le jeu de test",
      ],
      explanation:
        "Une époque correspond à un parcours complet du jeu d'entraînement. Elle contient plusieurs mises à jour quand on entraîne par lots.",
    },
    en: {
      prompt: "What is an epoch?",
      options: [
        "One full pass over the whole training set",
        "A single weight update",
        "The number of examples in a batch",
        "One evaluation on the test set",
      ],
      explanation:
        "An epoch is one complete pass over the training set. It contains many updates when training in batches.",
    },
  },
  {
    slide: 16,
    fr: {
      prompt: "Comment se calcule la précision (precision) d'un classifieur ?",
      options: ["VP / (VP + FP)", "VP / (VP + FN)", "(VP + VN) / total", "FP / (FP + VN)"],
      explanation:
        "La précision est la part des prédictions positives qui sont correctes : vrais positifs divisés par tous les positifs prédits.",
    },
    en: {
      prompt: "How is a classifier's precision computed?",
      options: ["TP / (TP + FP)", "TP / (TP + FN)", "(TP + TN) / total", "FP / (FP + TN)"],
      explanation:
        "Precision is the share of positive predictions that are correct: true positives divided by all predicted positives.",
    },
  },
  {
    slide: 17,
    answer: 1,
    fr: {
      prompt: "Vrai ou faux ? L'exactitude (accuracy) est une métrique fiable quand les classes sont très déséquilibrées.",
      options: ["Vrai", "Faux"],
      explanation:
        "Faux : avec 99 % d'exemples négatifs, un modèle qui répond toujours « négatif » atteint 99 % d'exactitude sans rien détecter. On regarde alors précision et rappel.",
    },
    en: {
      prompt: "True or false? Accuracy is a reliable metric when classes are heavily imbalanced.",
      options: ["True", "False"],
      explanation:
        "False: with 99% negative examples, a model that always answers “negative” reaches 99% accuracy and detects nothing. Look at precision and recall instead.",
    },
  },
  {
    slide: 17,
    answer: 0,
    fr: {
      prompt: "Vrai ou faux ? Un faux positif est un exemple négatif que le modèle a prédit positif.",
      options: ["Vrai", "Faux"],
      explanation:
        "Vrai : « faux » dit que la prédiction est erronée, « positif » dit ce que le modèle a prédit.",
    },
    en: {
      prompt: "True or false? A false positive is a negative example the model predicted as positive.",
      options: ["True", "False"],
      explanation: "True: “false” says the prediction is wrong, “positive” says what the model predicted.",
    },
  },
  {
    slide: 19,
    fr: {
      prompt: "Dans une validation croisée à k plis, combien de fois chaque pli sert-il de validation ?",
      options: ["Une seule fois", "k fois", "k − 1 fois", "Jamais"],
      explanation:
        "On entraîne k modèles : chacun garde un pli différent pour la validation et s'entraîne sur les k − 1 autres.",
    },
    en: {
      prompt: "In k-fold cross-validation, how many times does each fold serve as validation?",
      options: ["Exactly once", "k times", "k − 1 times", "Never"],
      explanation:
        "You train k models: each holds out a different fold for validation and trains on the other k − 1.",
    },
  },
  {
    slide: 20,
    fr: {
      prompt: "Quel algorithme est une méthode de clustering non supervisée ?",
      options: ["k-means", "Régression logistique", "k plus proches voisins", "Forêt aléatoire"],
      explanation:
        "k-means regroupe des points non étiquetés en k groupes. Les trois autres sont des méthodes supervisées ; attention à ne pas confondre k-means et k-NN.",
    },
    en: {
      prompt: "Which algorithm is an unsupervised clustering method?",
      options: ["k-means", "Logistic regression", "k-nearest neighbours", "Random forest"],
      explanation:
        "k-means groups unlabelled points into k clusters. The other three are supervised methods. Do not confuse k-means with k-NN.",
    },
  },
  {
    slide: 21,
    fr: {
      prompt: "Pour quel modèle la mise à l'échelle des variables est-elle la plus importante ?",
      options: ["k plus proches voisins", "Arbre de décision", "Forêt aléatoire", "Classifieur naïf bayésien"],
      explanation:
        "k-NN repose sur des distances : une variable à grande échelle domine le calcul. Les arbres, eux, ne comparent qu'une variable à la fois.",
    },
    en: {
      prompt: "For which model does feature scaling matter most?",
      options: ["k-nearest neighbours", "Decision tree", "Random forest", "Naive Bayes classifier"],
      explanation:
        "k-NN relies on distances, so a large-scale feature dominates the computation. Trees only ever compare one feature at a time.",
    },
  },
  {
    slide: 22,
    fr: {
      prompt: "Que calcule la fonction d'activation ReLU ?",
      options: ["max(0, x)", "1 / (1 + e^(−x))", "tanh(x)", "x²"],
      explanation: "ReLU laisse passer les valeurs positives et met les négatives à zéro : f(x) = max(0, x).",
    },
    en: {
      prompt: "What does the ReLU activation function compute?",
      options: ["max(0, x)", "1 / (1 + e^(−x))", "tanh(x)", "x²"],
      explanation: "ReLU passes positive values through and sets negative ones to zero: f(x) = max(0, x).",
    },
  },
  {
    slide: 23,
    fr: {
      prompt: "Quel est le rôle de la rétropropagation ?",
      options: [
        "Calculer le gradient de la perte par rapport à chaque poids",
        "Initialiser les poids du réseau",
        "Choisir le nombre de couches",
        "Mélanger les données entre deux époques",
      ],
      explanation:
        "La rétropropagation applique la règle de dérivation en chaîne, de la sortie vers l'entrée, pour obtenir le gradient utilisé par la descente de gradient.",
    },
    en: {
      prompt: "What is backpropagation for?",
      options: [
        "Computing the gradient of the loss with respect to every weight",
        "Initialising the network's weights",
        "Choosing the number of layers",
        "Shuffling the data between epochs",
      ],
      explanation:
        "Backpropagation applies the chain rule from the output back to the input to get the gradient that gradient descent then uses.",
    },
  },
  {
    slide: 24,
    fr: {
      prompt: "Que fait le dropout pendant l'entraînement ?",
      options: [
        "Il désactive aléatoirement une partie des neurones",
        "Il supprime les exemples mal classés",
        "Il réduit le taux d'apprentissage à chaque époque",
        "Il arrête l'entraînement quand la perte remonte",
      ],
      explanation:
        "En coupant des neurones au hasard à chaque passe, le dropout empêche le réseau de dépendre de quelques neurones : c'est une régularisation.",
    },
    en: {
      prompt: "What does dropout do during training?",
      options: [
        "It randomly switches off a share of the neurons",
        "It removes misclassified examples",
        "It lowers the learning rate every epoch",
        "It stops training when the loss goes back up",
      ],
      explanation:
        "By cutting random neurons on each pass, dropout keeps the network from relying on a few of them: it is a form of regularisation.",
    },
  },
];

export function sampleDeck(lang: Lang): DeckInfo {
  return DECK[lang];
}

export function sampleQuestions(lang: Lang, random: () => number = Math.random): Question[] {
  const questions: Question[] = [];
  for (const item of ITEMS) {
    const text = item[lang];
    const question = shapeQuestion(
      {
        prompt: text.prompt,
        options: text.options,
        answer: item.answer ?? 0,
        explanation: text.explanation,
        source: { deck: DECK[lang].name, slide: item.slide },
      },
      random,
    );
    if (question) questions.push(shuffleOptions(question, random));
  }
  return questions;
}
