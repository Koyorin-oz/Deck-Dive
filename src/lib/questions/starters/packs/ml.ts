import { picked, typed, type StarterItem } from "../item";

export const ml: StarterItem[] = [
  typed({
    fr: {
      q: "Comment appelle-t-on l'apprentissage où chaque exemple est fourni avec son étiquette ?",
      a: ["apprentissage supervisé", "supervisé"],
      why: "En supervisé, chaque exemple d'entraînement vient avec la réponse attendue, et le modèle apprend à la prédire.",
    },
    en: {
      q: "What do we call learning where every example comes with its label?",
      a: ["supervised learning", "supervised"],
      why: "In supervised learning every training example comes with the expected answer, and the model learns to predict it.",
    },
  }),
  typed({
    fr: {
      q: "Prédire une valeur numérique continue, comme le prix d'un appartement, est un problème de…",
      a: ["régression"],
      why: "La cible est un nombre continu : c'est de la régression. La classification, elle, prédit une catégorie.",
    },
    en: {
      q: "Predicting a continuous number, such as the price of a flat, is a problem of…",
      a: ["regression"],
      why: "The target is a continuous number, so this is regression. Classification predicts a category instead.",
    },
  }),
  typed({
    fr: {
      q: "Quel phénomène touche un modèle excellent à l'entraînement mais mauvais sur de nouvelles données ?",
      a: ["surapprentissage", "sur-apprentissage", "surajustement"],
      why: "Le modèle a mémorisé le jeu d'entraînement, bruit compris, au lieu d'apprendre ce qui se généralise.",
    },
    en: {
      q: "What affects a model that is excellent on training data but poor on new data?",
      a: ["overfitting", "overfit"],
      why: "The model memorised the training set, noise included, instead of learning what generalises.",
    },
  }),
  typed({
    fr: {
      q: "Quel jeu de données sert à régler les hyperparamètres, sans toucher au jeu de test ?",
      a: ["jeu de validation", "validation", "ensemble de validation"],
      why: "On compare les réglages sur le jeu de validation. Le jeu de test ne sert qu'une fois, à la toute fin.",
    },
    en: {
      q: "Which dataset is used to tune hyperparameters, leaving the test set untouched?",
      a: ["validation set", "validation", "dev set"],
      why: "Settings are compared on the validation set. The test set is used once, at the very end.",
    },
  }),
  typed({
    fr: {
      q: "Quel hyperparamètre règle la taille des pas en descente de gradient ?",
      a: ["taux d'apprentissage", "pas d'apprentissage"],
      why: "Le taux d'apprentissage multiplie le gradient à chaque mise à jour : il fixe la longueur de chaque pas.",
    },
    en: {
      q: "Which hyperparameter sets the size of the steps in gradient descent?",
      a: ["learning rate", "step size"],
      why: "The learning rate multiplies the gradient at each update: it sets how long each step is.",
    },
  }),
  typed({
    fr: {
      q: "Comment appelle-t-on un passage complet sur tout le jeu d'entraînement ?",
      a: ["époque"],
      why: "Une époque correspond à une passe sur tous les exemples d'entraînement, souvent découpée en mini-lots.",
    },
    en: {
      q: "What is one full pass over the whole training set called?",
      a: ["epoch"],
      why: "An epoch is one pass over every training example, usually split into mini-batches.",
    },
  }),
  typed({
    fr: {
      q: "Quel algorithme de clustering regroupe les points autour de k centres ?",
      a: ["k-means", "k-moyennes"],
      why: "K-means affecte chaque point au centre le plus proche, puis recalcule les centres, jusqu'à stabilisation.",
    },
    en: {
      q: "Which clustering algorithm groups points around k centres?",
      a: ["k-means"],
      why: "K-means assigns each point to its nearest centre, then recomputes the centres, until nothing moves.",
    },
  }),
  typed({
    fr: {
      q: "Quelle fonction d'activation renvoie max(0, x) ?",
      a: ["ReLU", "unité linéaire rectifiée"],
      why: "ReLU laisse passer les valeurs positives et met les négatives à zéro. Elle est simple et limite la disparition du gradient.",
    },
    en: {
      q: "Which activation function returns max(0, x)?",
      a: ["ReLU", "rectified linear unit"],
      why: "ReLU lets positive values through and sets negative ones to zero. It is cheap and limits vanishing gradients.",
    },
  }),
  typed({
    fr: {
      q: "Quel algorithme calcule les gradients d'un réseau de neurones, de la sortie vers l'entrée ?",
      a: ["rétropropagation", "rétropropagation du gradient"],
      why: "La rétropropagation applique la règle de dérivation en chaîne couche par couche, en partant de l'erreur en sortie.",
    },
    en: {
      q: "Which algorithm computes the gradients of a neural network, from the output back to the input?",
      a: ["backpropagation", "backprop"],
      why: "Backpropagation applies the chain rule layer by layer, starting from the error at the output.",
    },
  }),
  typed({
    fr: {
      q: "Quelle technique désactive des neurones au hasard pendant l'entraînement ?",
      a: ["dropout"],
      why: "Le dropout coupe des neurones au hasard à chaque étape, ce qui empêche le réseau de dépendre de quelques-uns.",
    },
    en: {
      q: "Which technique switches off random neurons during training?",
      a: ["dropout"],
      why: "Dropout disables random neurons at each step, so the network cannot rely on just a few of them.",
    },
  }),
  typed({
    fr: {
      q: "Quelle métrique vaut VP / (VP + FP), avec VP les vrais positifs et FP les faux positifs ?",
      a: ["précision"],
      why: "La précision est la part des prédictions positives qui sont justes. Le rappel divise, lui, par VP + FN.",
    },
    en: {
      q: "Which metric equals TP / (TP + FP), with TP the true positives and FP the false positives?",
      a: ["precision", "positive predictive value"],
      why: "Precision is the share of positive predictions that are right. Recall divides by TP + FN instead.",
    },
  }),
  typed({
    fr: {
      q: "Dans une validation croisée à 5 plis, combien de fois entraîne-t-on le modèle ?",
      a: ["5"],
      why: "Chaque pli sert une fois de validation pendant que les quatre autres servent à l'entraînement : cinq entraînements.",
    },
    en: {
      q: "In 5-fold cross-validation, how many times is the model trained?",
      a: ["5"],
      why: "Each fold is the validation set once while the other four are used for training: five training runs.",
    },
  }),
  picked({
    fr: {
      q: "En descente de gradient, que risque-t-on avec un taux d'apprentissage trop élevé ?",
      options: [
        "Les mises à jour dépassent le minimum et la perte oscille ou diverge",
        "L'entraînement converge, mais beaucoup trop lentement",
        "Le modèle reste bloqué dans le premier minimum local venu",
        "Les gradients deviennent tous nuls dès la première époque",
      ],
      why: "Des pas trop grands sautent par-dessus le minimum : la perte rebondit, voire explose. Un taux trop faible, lui, ralentit la convergence.",
    },
    en: {
      q: "In gradient descent, what is the risk of a learning rate that is too high?",
      options: [
        "Updates overshoot the minimum and the loss oscillates or diverges",
        "Training converges, but far too slowly",
        "The model gets stuck in the first local minimum it meets",
        "All gradients become zero from the first epoch",
      ],
      why: "Steps that are too long jump over the minimum: the loss bounces around or blows up. A rate that is too low slows convergence instead.",
    },
  }),
  picked({
    fr: {
      q: "Pourquoi l'exactitude (accuracy) est-elle trompeuse quand 99 % des exemples sont négatifs ?",
      options: [
        "Un modèle qui répond toujours « négatif » obtient 99 % sans rien détecter",
        "Elle ne peut pas se calculer quand une classe est rare",
        "Elle pénalise deux fois les faux positifs",
        "Elle dépend du seuil de décision, contrairement au rappel",
      ],
      why: "Avec des classes très déséquilibrées, prédire toujours la classe majoritaire donne une exactitude élevée et un rappel nul. On regarde plutôt précision, rappel ou F1.",
    },
    en: {
      q: "Why is accuracy misleading when 99% of the examples are negative?",
      options: [
        "A model that always answers “negative” scores 99% while detecting nothing",
        "It cannot be computed when one class is rare",
        "It counts false positives twice",
        "It depends on the decision threshold, unlike recall",
      ],
      why: "With heavily imbalanced classes, always predicting the majority class gives high accuracy and zero recall. Precision, recall or F1 say more.",
    },
  }),
  picked({
    fr: {
      q: "Quel est l'effet de la régularisation L2 sur un modèle ?",
      options: [
        "Elle pénalise les grands poids, ce qui limite le surapprentissage",
        "Elle met exactement à zéro la plupart des poids",
        "Elle accélère la convergence en augmentant le taux d'apprentissage",
        "Elle supprime les exemples aberrants du jeu d'entraînement",
      ],
      why: "L2 ajoute à la perte la somme des carrés des poids : le modèle préfère des poids petits, donc une fonction plus lisse. Mettre des poids à zéro, c'est L1.",
    },
    en: {
      q: "What does L2 regularisation do to a model?",
      options: [
        "It penalises large weights, which limits overfitting",
        "It sets most weights to exactly zero",
        "It speeds up convergence by raising the learning rate",
        "It removes outliers from the training set",
      ],
      why: "L2 adds the sum of squared weights to the loss: the model prefers small weights, hence a smoother function. Zeroing weights is what L1 does.",
    },
  }),
];
