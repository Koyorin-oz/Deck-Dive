import { picked, typed, type StarterItem } from "../item";

export const ocean: StarterItem[] = [
  typed({
    fr: {
      q: "Quel est le plus grand océan de la planète ?",
      a: ["océan Pacifique", "Pacifique"],
      why: "Le Pacifique couvre environ un tiers de la surface du globe, plus que toutes les terres émergées réunies.",
    },
    en: {
      q: "Which is the largest ocean on the planet?",
      a: ["Pacific Ocean", "Pacific"],
      why: "The Pacific covers about a third of the globe, more than all the land put together.",
    },
  }),
  typed({
    fr: {
      q: "Dans quelle fosse océanique se trouve le point le plus profond du globe ?",
      a: ["fosse des Mariannes", "Mariannes"],
      why: "Challenger Deep, dans la fosse des Mariannes, descend à près de 10 935 m sous la surface.",
    },
    en: {
      q: "Which ocean trench holds the deepest point on Earth?",
      a: ["Mariana Trench", "Mariana", "Marianas Trench"],
      why: "Challenger Deep, in the Mariana Trench, lies almost 10,935 m below the surface.",
    },
  }),
  typed({
    fr: {
      q: "Quel est le plus grand animal ayant jamais vécu ?",
      a: ["baleine bleue", "rorqual bleu"],
      why: "La baleine bleue peut dépasser 30 m et 150 tonnes, davantage que les plus grands dinosaures connus.",
    },
    en: {
      q: "Which is the largest animal that has ever lived?",
      a: ["blue whale"],
      why: "The blue whale can exceed 30 m and 150 tonnes, more than the largest known dinosaurs.",
    },
  }),
  typed({
    fr: {
      q: "Combien de bras possède une pieuvre ?",
      a: ["8"],
      why: "Huit bras, d'où le nom « octopus ». Chacun porte des ventouses et une bonne part des neurones de l'animal.",
    },
    en: {
      q: "How many arms does an octopus have?",
      a: ["8"],
      why: "Eight arms, hence the name. Each one carries suckers and a large share of the animal's neurons.",
    },
  }),
  typed({
    fr: {
      q: "Combien de cœurs possède une pieuvre ?",
      a: ["3"],
      why: "Deux cœurs envoient le sang vers les branchies, le troisième vers le reste du corps.",
    },
    en: {
      q: "How many hearts does an octopus have?",
      a: ["3"],
      why: "Two hearts pump blood through the gills, the third to the rest of the body.",
    },
  }),
  typed({
    fr: {
      q: "Quel gaz, en se dissolvant dans l'eau de mer, rend les océans plus acides ?",
      a: ["dioxyde de carbone", "CO2", "gaz carbonique"],
      why: "Le CO₂ dissous forme de l'acide carbonique, ce qui abaisse le pH et fragilise coraux et coquillages.",
    },
    en: {
      q: "Which gas makes the oceans more acidic as it dissolves in sea water?",
      a: ["carbon dioxide", "CO2"],
      why: "Dissolved CO₂ forms carbonic acid, which lowers the pH and weakens corals and shells.",
    },
  }),
  typed({
    fr: {
      q: "Comment appelle-t-on la production de lumière par un être vivant ?",
      a: ["bioluminescence"],
      why: "Une réaction chimique, souvent entre luciférine et luciférase, produit cette lumière. Elle est très répandue dans les grands fonds.",
    },
    en: {
      q: "What is the production of light by a living organism called?",
      a: ["bioluminescence"],
      why: "A chemical reaction, often between luciferin and luciferase, produces this light. It is very common in the deep sea.",
    },
  }),
  typed({
    fr: {
      q: "Quel est le plus grand récif corallien du monde, au large de l'Australie ?",
      a: ["Grande Barrière de corail", "Grande Barrière"],
      why: "La Grande Barrière de corail s'étend sur plus de 2 300 km le long de la côte du Queensland.",
    },
    en: {
      q: "Which is the largest coral reef in the world, off the coast of Australia?",
      a: ["Great Barrier Reef", "Great Barrier"],
      why: "The Great Barrier Reef stretches for more than 2,300 km along the coast of Queensland.",
    },
  }),
  typed({
    fr: {
      q: "Quel poisson des abysses attire ses proies avec un leurre lumineux ?",
      a: ["baudroie", "baudroie abyssale", "poisson-pêcheur"],
      why: "La baudroie abyssale agite devant sa gueule un filament dont l'extrémité abrite des bactéries lumineuses.",
    },
    en: {
      q: "Which deep-sea fish lures its prey with a glowing bait?",
      a: ["anglerfish", "angler fish", "angler"],
      why: "The deep-sea anglerfish dangles a filament in front of its mouth, tipped with glowing bacteria.",
    },
  }),
  typed({
    fr: {
      q: "Comment appelle-t-on la zone la plus profonde de l'océan, au-delà de 6 000 m ?",
      a: ["zone hadale", "hadale", "hadopélagique"],
      why: "La zone hadale, du nom d'Hadès, ne concerne que les fosses océaniques.",
    },
    en: {
      q: "What is the deepest zone of the ocean, below 6,000 m, called?",
      a: ["hadal zone", "hadal", "hadopelagic"],
      why: "The hadal zone, named after Hades, exists only in ocean trenches.",
    },
  }),
  typed({
    fr: {
      q: "Quel phénomène, dû surtout à l'attraction de la Lune, fait monter et descendre le niveau de la mer ?",
      a: ["marée", "marées"],
      why: "L'attraction de la Lune, et dans une moindre mesure du Soleil, déforme les océans : c'est la marée.",
    },
    en: {
      q: "Which phenomenon, mostly caused by the pull of the Moon, makes the sea level rise and fall?",
      a: ["tide", "tides"],
      why: "The pull of the Moon, and to a lesser extent of the Sun, deforms the oceans: that is the tide.",
    },
  }),
  typed({
    fr: {
      q: "À un pour cent près, quel pourcentage de la surface de la Terre les océans recouvrent-ils ?",
      a: ["71 %", "70 %", "72 %"],
      why: "Les océans couvrent environ 71 % de la surface du globe.",
    },
    en: {
      q: "To within one percent, what percentage of the Earth's surface do the oceans cover?",
      a: ["71%", "70%", "72%"],
      why: "The oceans cover about 71% of the globe.",
    },
  }),
  picked({
    fr: {
      q: "Pourquoi tant d'animaux des grands fonds sont-ils rouges ?",
      options: [
        "La lumière rouge n'atteint pas ces profondeurs : un animal rouge y paraît noir",
        "Le rouge attire les proies, qui le confondent avec de la nourriture",
        "Le pigment rouge les protège de la pression",
        "Le rouge renvoie mieux la bioluminescence de leurs congénères",
      ],
      why: "L'eau absorbe le rouge dans les premières dizaines de mètres. Sans lumière rouge à réfléchir, un animal rouge est pratiquement invisible.",
    },
    en: {
      q: "Why are so many deep-sea animals red?",
      options: [
        "Red light does not reach those depths, so a red animal looks black",
        "Red attracts prey, which mistake it for food",
        "The red pigment protects them from pressure",
        "Red reflects the bioluminescence of their own kind better",
      ],
      why: "Water absorbs red within the first tens of metres. With no red light to reflect, a red animal is practically invisible.",
    },
  }),
  picked({
    fr: {
      q: "Qu'est-ce que la thermocline ?",
      options: [
        "La couche où la température de l'eau chute rapidement avec la profondeur",
        "La profondeur à partir de laquelle la lumière ne pénètre plus",
        "Un courant chaud qui longe les côtes des continents",
        "La limite entre l'eau douce d'un fleuve et l'eau de mer",
      ],
      why: "La thermocline sépare l'eau de surface, chaude et brassée, de l'eau profonde, froide et dense.",
    },
    en: {
      q: "What is the thermocline?",
      options: [
        "The layer where water temperature drops quickly with depth",
        "The depth below which light no longer penetrates",
        "A warm current that runs along the coasts of continents",
        "The boundary between a river's fresh water and sea water",
      ],
      why: "The thermocline separates warm, mixed surface water from cold, dense deep water.",
    },
  }),
  picked({
    fr: {
      q: "De combien la pression augmente-t-elle quand on descend de 10 m sous l'eau ?",
      options: [
        "D'environ une atmosphère",
        "D'environ dix atmosphères",
        "D'environ un dixième d'atmosphère",
        "Elle double tous les 10 m",
      ],
      why: "Une colonne de 10 m d'eau pèse à peu près autant que toute l'atmosphère : au fond de la fosse des Mariannes, la pression dépasse 1 000 atmosphères.",
    },
    en: {
      q: "By how much does pressure increase when you go 10 m down under water?",
      options: [
        "By about one atmosphere",
        "By about ten atmospheres",
        "By about a tenth of an atmosphere",
        "It doubles every 10 m",
      ],
      why: "A 10 m column of water weighs about as much as the whole atmosphere: at the bottom of the Mariana Trench, pressure exceeds 1,000 atmospheres.",
    },
  }),
];
