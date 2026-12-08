import { picked, typed, type StarterItem } from "../item";

export const algorithms: StarterItem[] = [
  typed({
    fr: {
      q: "Quelle structure de données fonctionne en « dernier entré, premier sorti » ?",
      a: ["pile"],
      why: "Dans une pile (LIFO), on empile et on dépile du même côté : le dernier élément ajouté sort en premier.",
    },
    en: {
      q: "Which data structure works as “last in, first out”?",
      a: ["stack"],
      why: "In a stack (LIFO), you push and pop on the same side: the last element added leaves first.",
    },
  }),
  typed({
    fr: {
      q: "Quelle structure de données fonctionne en « premier entré, premier sorti » ?",
      a: ["file", "file d'attente"],
      why: "Dans une file (FIFO), on ajoute à un bout et on retire à l'autre, comme dans une file d'attente.",
    },
    en: {
      q: "Which data structure works as “first in, first out”?",
      a: ["queue"],
      why: "In a queue (FIFO), you add at one end and remove at the other, like people waiting in line.",
    },
  }),
  typed({
    fr: {
      q: "Quelle est la complexité en temps d'une recherche dichotomique dans un tableau trié ?",
      a: ["O(log n)", "log n", "logarithmique"],
      why: "Chaque comparaison élimine la moitié du tableau : il faut au plus log₂(n) étapes.",
    },
    en: {
      q: "What is the time complexity of a binary search in a sorted array?",
      a: ["O(log n)", "log n", "logarithmic"],
      why: "Each comparison rules out half of the array: at most log₂(n) steps are needed.",
    },
  }),
  typed({
    fr: {
      q: "Quel algorithme de tri partitionne le tableau autour d'un pivot ?",
      a: ["tri rapide", "quicksort"],
      why: "Le tri rapide place les éléments plus petits que le pivot d'un côté, les plus grands de l'autre, puis recommence sur chaque moitié.",
    },
    en: {
      q: "Which sorting algorithm partitions the array around a pivot?",
      a: ["quicksort", "quick sort"],
      why: "Quicksort puts the elements smaller than the pivot on one side, the larger ones on the other, then recurses on each half.",
    },
  }),
  typed({
    fr: {
      q: "Quel tri stable en O(n log n) coupe le tableau en deux, trie chaque moitié puis les réunit ?",
      a: ["tri fusion"],
      why: "Le tri fusion divise jusqu'à des tableaux d'un élément, puis fusionne les moitiés triées en temps linéaire.",
    },
    en: {
      q: "Which stable O(n log n) sort splits the array in two, sorts each half, then combines them?",
      a: ["merge sort", "mergesort"],
      why: "Merge sort divides down to one-element arrays, then merges the sorted halves in linear time.",
    },
  }),
  typed({
    fr: {
      q: "Quel parcours de graphe utilise une file et explore niveau par niveau ?",
      a: ["parcours en largeur", "BFS", "largeur"],
      why: "Le parcours en largeur visite d'abord tous les voisins, puis les voisins des voisins : il trouve les plus courts chemins en nombre d'arêtes.",
    },
    en: {
      q: "Which graph traversal uses a queue and explores level by level?",
      a: ["breadth-first search", "BFS", "breadth-first"],
      why: "Breadth-first search visits all neighbours first, then their neighbours: it finds shortest paths in number of edges.",
    },
  }),
  typed({
    fr: {
      q: "Quel parcours de graphe s'enfonce le plus loin possible avant de revenir en arrière ?",
      a: ["parcours en profondeur", "DFS", "profondeur"],
      why: "Le parcours en profondeur suit un chemin jusqu'au bout, puis revient sur ses pas. Il s'écrit naturellement avec une pile ou en récursif.",
    },
    en: {
      q: "Which graph traversal goes as far as it can before backtracking?",
      a: ["depth-first search", "DFS", "depth-first"],
      why: "Depth-first search follows a path to its end, then backtracks. It is naturally written with a stack or recursion.",
    },
  }),
  typed({
    fr: {
      q: "Quel algorithme trouve les plus courts chemins depuis une source, dans un graphe à poids positifs ?",
      a: ["Dijkstra", "algorithme de Dijkstra"],
      why: "Dijkstra traite toujours le sommet non visité le plus proche de la source, ce qui n'est correct que sans poids négatif.",
    },
    en: {
      q: "Which algorithm finds the shortest paths from one source in a graph with positive weights?",
      a: ["Dijkstra", "Dijkstra's algorithm"],
      why: "Dijkstra always processes the unvisited vertex closest to the source, which is only correct with no negative weight.",
    },
  }),
  typed({
    fr: {
      q: "Quelle structure associe des clés à des valeurs, avec un accès en O(1) en moyenne ?",
      a: ["table de hachage", "dictionnaire", "hashmap"],
      why: "Une fonction de hachage transforme la clé en indice de tableau, ce qui donne un accès direct en moyenne.",
    },
    en: {
      q: "Which structure maps keys to values, with O(1) access on average?",
      a: ["hash table", "hash map", "dictionary"],
      why: "A hash function turns the key into an array index, which gives direct access on average.",
    },
  }),
  typed({
    fr: {
      q: "Comment qualifie-t-on une fonction qui s'appelle elle-même ?",
      a: ["récursive", "fonction récursive", "récursivité"],
      why: "Une fonction récursive se définit à partir d'elle-même sur un problème plus petit, avec un cas de base pour s'arrêter.",
    },
    en: {
      q: "What do we call a function that calls itself?",
      a: ["recursive", "recursive function", "recursion"],
      why: "A recursive function is defined in terms of itself on a smaller problem, with a base case to stop.",
    },
  }),
  typed({
    fr: {
      q: "Quelle technique mémorise les solutions des sous-problèmes pour ne jamais les recalculer ?",
      a: ["programmation dynamique", "mémoïsation"],
      why: "La programmation dynamique stocke chaque résultat intermédiaire : un sous-problème qui revient souvent n'est résolu qu'une fois.",
    },
    en: {
      q: "Which technique stores the solutions of subproblems so they are never computed twice?",
      a: ["dynamic programming", "memoization", "memoisation"],
      why: "Dynamic programming stores every intermediate result: a subproblem that keeps coming back is solved only once.",
    },
  }),
  typed({
    fr: {
      q: "Quelle structure en arbre garde toujours le plus petit élément à sa racine ?",
      a: ["tas", "tas binaire", "tas min"],
      why: "Dans un tas min, chaque nœud est plus petit que ses enfants. C'est la structure derrière les files de priorité.",
    },
    en: {
      q: "Which tree structure always keeps the smallest element at its root?",
      a: ["heap", "binary heap", "min-heap"],
      why: "In a min-heap every node is smaller than its children. It is the structure behind priority queues.",
    },
  }),
  picked({
    fr: {
      q: "Pourquoi le tri rapide peut-il dégénérer en O(n²) ?",
      options: [
        "Un pivot toujours extrême donne des partitions de tailles 0 et n − 1",
        "Il compare chaque élément à tous les autres, quel que soit le pivot",
        "La fusion des deux moitiés coûte O(n) à chaque niveau",
        "Il a besoin d'un tableau auxiliaire de taille n à chaque appel",
      ],
      why: "Si le pivot est chaque fois le plus petit ou le plus grand élément, on ne retire qu'un élément par niveau : n niveaux de coût O(n).",
    },
    en: {
      q: "Why can quicksort degrade to O(n²)?",
      options: [
        "A pivot that is always extreme gives partitions of sizes 0 and n − 1",
        "It compares each element with all the others, whatever the pivot",
        "Merging the two halves costs O(n) at each level",
        "It needs an auxiliary array of size n on every call",
      ],
      why: "If the pivot is the smallest or largest element every time, only one element is removed per level: n levels of O(n) work.",
    },
  }),
  picked({
    fr: {
      q: "Qu'est-ce qui distingue un algorithme glouton de la programmation dynamique ?",
      options: [
        "Le glouton fait à chaque étape le meilleur choix local, sans jamais y revenir",
        "Le glouton explore toutes les solutions avant de choisir",
        "Le glouton garantit toujours la solution optimale, pas la programmation dynamique",
        "Le glouton ne s'applique qu'aux graphes, la programmation dynamique qu'aux tableaux",
      ],
      why: "Un glouton s'engage sur un choix localement optimal. La programmation dynamique compare les sous-solutions, ce qui est plus coûteux mais correct plus souvent.",
    },
    en: {
      q: "What sets a greedy algorithm apart from dynamic programming?",
      options: [
        "Greedy makes the best local choice at each step and never revisits it",
        "Greedy explores every solution before choosing",
        "Greedy always guarantees the optimal solution, dynamic programming does not",
        "Greedy only applies to graphs, dynamic programming only to arrays",
      ],
      why: "A greedy algorithm commits to a locally optimal choice. Dynamic programming compares sub-solutions, which costs more but is correct more often.",
    },
  }),
  picked({
    fr: {
      q: "Pourquoi une table de hachage doit-elle gérer les collisions ?",
      options: [
        "Deux clés différentes peuvent donner le même indice",
        "Une même clé peut donner deux indices différents",
        "Les clés doivent rester triées pour la recherche",
        "Le tableau ne peut pas être agrandi une fois créé",
      ],
      why: "Il y a plus de clés possibles que de cases : deux clés finissent forcément au même endroit. On chaîne alors les entrées ou on sonde une autre case.",
    },
    en: {
      q: "Why does a hash table have to handle collisions?",
      options: [
        "Two different keys can produce the same index",
        "The same key can produce two different indexes",
        "Keys must stay sorted for lookups to work",
        "The array cannot be resized once created",
      ],
      why: "There are more possible keys than slots: two keys are bound to land in the same place. Entries are then chained, or another slot is probed.",
    },
  }),
];
