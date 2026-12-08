import { picked, typed, type StarterItem } from "../item";

export const databases: StarterItem[] = [
  typed({
    fr: {
      q: "Quelle commande SQL lit des lignes dans une table ?",
      a: ["SELECT"],
      why: "SELECT interroge les données. INSERT, UPDATE et DELETE les modifient.",
    },
    en: {
      q: "Which SQL command reads rows from a table?",
      a: ["SELECT"],
      why: "SELECT queries data. INSERT, UPDATE and DELETE change it.",
    },
  }),
  typed({
    fr: {
      q: "Quelle contrainte identifie de façon unique chaque ligne d'une table ?",
      a: ["clé primaire"],
      why: "Une clé primaire est unique et jamais NULL : elle désigne une ligne et une seule.",
    },
    en: {
      q: "Which constraint uniquely identifies each row of a table?",
      a: ["primary key", "PK"],
      why: "A primary key is unique and never NULL: it points to one row and only one.",
    },
  }),
  typed({
    fr: {
      q: "Quelle contrainte relie une colonne à l'identifiant d'une autre table ?",
      a: ["clé étrangère"],
      why: "Une clé étrangère doit correspondre à une ligne existante de la table référencée : c'est l'intégrité référentielle.",
    },
    en: {
      q: "Which constraint links a column to the identifier of another table?",
      a: ["foreign key", "FK"],
      why: "A foreign key must match an existing row of the referenced table: that is referential integrity.",
    },
  }),
  typed({
    fr: {
      q: "Quelle clause SQL filtre les lignes avant tout regroupement ?",
      a: ["WHERE"],
      why: "WHERE s'applique ligne par ligne, avant GROUP BY. Elle ne peut donc pas contenir de fonction d'agrégation.",
    },
    en: {
      q: "Which SQL clause filters rows before any grouping?",
      a: ["WHERE"],
      why: "WHERE applies row by row, before GROUP BY. That is why it cannot contain an aggregate function.",
    },
  }),
  typed({
    fr: {
      q: "Quelle clause SQL filtre les groupes une fois le GROUP BY appliqué ?",
      a: ["HAVING"],
      why: "HAVING s'applique aux groupes : c'est là qu'on écrit une condition sur COUNT, SUM ou AVG.",
    },
    en: {
      q: "Which SQL clause filters groups once GROUP BY has been applied?",
      a: ["HAVING"],
      why: "HAVING applies to groups: this is where a condition on COUNT, SUM or AVG goes.",
    },
  }),
  typed({
    fr: {
      q: "Quelle opération SQL combine les lignes de deux tables selon une condition ?",
      a: ["jointure"],
      why: "Une jointure associe les lignes de deux tables qui vérifient la condition, le plus souvent une égalité de clés.",
    },
    en: {
      q: "Which SQL operation combines the rows of two tables according to a condition?",
      a: ["join", "inner join"],
      why: "A join pairs the rows of two tables that satisfy the condition, most often an equality between keys.",
    },
  }),
  typed({
    fr: {
      q: "Dans ACID, que désigne la lettre A ?",
      a: ["atomicité"],
      why: "Atomicité : une transaction s'exécute en entier ou pas du tout. Viennent ensuite cohérence, isolation et durabilité.",
    },
    en: {
      q: "In ACID, what does the letter A stand for?",
      a: ["atomicity"],
      why: "Atomicity: a transaction runs entirely or not at all. Then come consistency, isolation and durability.",
    },
  }),
  typed({
    fr: {
      q: "Quelle structure accélère les recherches sur une colonne, au prix d'écritures plus lentes ?",
      a: ["index"],
      why: "Un index, souvent un arbre B, évite de parcourir toute la table, mais doit être mis à jour à chaque écriture.",
    },
    en: {
      q: "Which structure speeds up lookups on a column, at the cost of slower writes?",
      a: ["index"],
      why: "An index, often a B-tree, avoids scanning the whole table, but has to be updated on every write.",
    },
  }),
  typed({
    fr: {
      q: "Quelle commande SQL annule une transaction en cours ?",
      a: ["ROLLBACK"],
      why: "ROLLBACK défait tout ce que la transaction a modifié. COMMIT, à l'inverse, le rend définitif.",
    },
    en: {
      q: "Which SQL command cancels the current transaction?",
      a: ["ROLLBACK"],
      why: "ROLLBACK undoes everything the transaction changed. COMMIT, on the contrary, makes it permanent.",
    },
  }),
  typed({
    fr: {
      q: "Quelle fonction d'agrégation SQL renvoie le nombre de lignes ?",
      a: ["COUNT", "COUNT(*)"],
      why: "COUNT(*) compte les lignes ; COUNT(colonne) ne compte que celles où la colonne n'est pas NULL.",
    },
    en: {
      q: "Which SQL aggregate function returns the number of rows?",
      a: ["COUNT", "COUNT(*)"],
      why: "COUNT(*) counts rows; COUNT(column) counts only those where the column is not NULL.",
    },
  }),
  typed({
    fr: {
      q: "Quel processus réorganise les tables pour éliminer la redondance des données ?",
      a: ["normalisation"],
      why: "La normalisation découpe les tables selon les dépendances fonctionnelles, pour qu'une information ne soit stockée qu'une fois.",
    },
    en: {
      q: "Which process reorganises tables to remove redundant data?",
      a: ["normalisation", "normalization"],
      why: "Normalisation splits tables along functional dependencies, so that each piece of information is stored once.",
    },
  }),
  typed({
    fr: {
      q: "Quel mot-clé SQL désigne l'absence de valeur ?",
      a: ["NULL"],
      why: "NULL n'est ni zéro ni une chaîne vide. On le teste avec IS NULL, jamais avec le signe égal.",
    },
    en: {
      q: "Which SQL keyword stands for the absence of a value?",
      a: ["NULL"],
      why: "NULL is neither zero nor an empty string. It is tested with IS NULL, never with the equals sign.",
    },
  }),
  picked({
    fr: {
      q: "Quelle différence y a-t-il entre INNER JOIN et LEFT JOIN ?",
      options: [
        "LEFT JOIN garde toutes les lignes de la table de gauche, même sans correspondance",
        "INNER JOIN garde toutes les lignes des deux tables, même sans correspondance",
        "LEFT JOIN ne renvoie que les lignes de gauche sans correspondance",
        "Aucune : LEFT JOIN est seulement plus rapide sur les grandes tables",
      ],
      why: "INNER JOIN ne renvoie que les paires qui correspondent. LEFT JOIN y ajoute les lignes de gauche restées seules, complétées par des NULL.",
    },
    en: {
      q: "What is the difference between INNER JOIN and LEFT JOIN?",
      options: [
        "LEFT JOIN keeps every row of the left table, even with no match",
        "INNER JOIN keeps every row of both tables, even with no match",
        "LEFT JOIN returns only the left rows that have no match",
        "None: LEFT JOIN is just faster on large tables",
      ],
      why: "INNER JOIN returns only matching pairs. LEFT JOIN adds the left rows that found no match, padded with NULLs.",
    },
  }),
  picked({
    fr: {
      q: "Qu'exige la troisième forme normale, en plus de la deuxième ?",
      options: [
        "Aucun attribut non-clé ne dépend d'un autre attribut non-clé",
        "Chaque colonne ne contient que des valeurs atomiques",
        "Chaque table possède une clé primaire composée",
        "Toutes les clés étrangères sont indexées",
      ],
      why: "La 3NF interdit les dépendances transitives : un attribut non-clé doit dépendre de la clé, et de rien d'autre.",
    },
    en: {
      q: "What does third normal form require on top of second normal form?",
      options: [
        "No non-key attribute depends on another non-key attribute",
        "Every column holds only atomic values",
        "Every table has a composite primary key",
        "Every foreign key is indexed",
      ],
      why: "3NF forbids transitive dependencies: a non-key attribute must depend on the key, and on nothing else.",
    },
  }),
  picked({
    fr: {
      q: "Comment se protège-t-on d'une injection SQL ?",
      options: [
        "Avec des requêtes paramétrées, qui séparent le code SQL des données",
        "En chiffrant la base de données sur le disque",
        "En masquant les messages d'erreur renvoyés à l'utilisateur",
        "En ajoutant un index sur les colonnes saisies par l'utilisateur",
      ],
      why: "Une requête paramétrée envoie les valeurs à part : la saisie de l'utilisateur n'est jamais interprétée comme du SQL.",
    },
    en: {
      q: "How do you protect against SQL injection?",
      options: [
        "With parameterised queries, which keep SQL code and data apart",
        "By encrypting the database on disk",
        "By hiding the error messages returned to the user",
        "By adding an index on the columns the user fills in",
      ],
      why: "A parameterised query sends the values separately: user input is never interpreted as SQL.",
    },
  }),
];
