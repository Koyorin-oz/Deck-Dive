import { picked, typed, type StarterItem } from "../item";

export const networks: StarterItem[] = [
  typed({
    fr: {
      q: "Combien de couches compte le modèle OSI ?",
      a: ["7"],
      why: "Physique, liaison, réseau, transport, session, présentation, application : sept couches.",
    },
    en: {
      q: "How many layers does the OSI model have?",
      a: ["7"],
      why: "Physical, data link, network, transport, session, presentation, application: seven layers.",
    },
  }),
  typed({
    fr: {
      q: "Quel protocole traduit un nom de domaine en adresse IP ?",
      a: ["DNS", "Domain Name System", "système de noms de domaine"],
      why: "Le DNS est l'annuaire d'Internet : il répond à « quelle est l'adresse de exemple.com ? ».",
    },
    en: {
      q: "Which protocol turns a domain name into an IP address?",
      a: ["DNS", "Domain Name System"],
      why: "DNS is the phone book of the Internet: it answers “what is the address of example.com?”.",
    },
  }),
  typed({
    fr: {
      q: "Quel protocole de transport garantit la livraison et l'ordre des données ?",
      a: ["TCP", "Transmission Control Protocol"],
      why: "TCP numérote les segments, les acquitte et retransmet ceux qui se perdent.",
    },
    en: {
      q: "Which transport protocol guarantees delivery and ordering of the data?",
      a: ["TCP", "Transmission Control Protocol"],
      why: "TCP numbers its segments, acknowledges them and retransmits the ones that get lost.",
    },
  }),
  typed({
    fr: {
      q: "Quel protocole de transport, sans connexion, préfère la vitesse à la fiabilité ?",
      a: ["UDP", "User Datagram Protocol"],
      why: "UDP envoie des datagrammes sans établir de connexion ni vérifier qu'ils arrivent.",
    },
    en: {
      q: "Which connectionless transport protocol favours speed over reliability?",
      a: ["UDP", "User Datagram Protocol"],
      why: "UDP sends datagrams without setting up a connection or checking that they arrive.",
    },
  }),
  typed({
    fr: {
      q: "Sur combien de bits est codée une adresse IPv4 ?",
      a: ["32 bits"],
      why: "Une adresse IPv4 fait 4 octets, soit 32 bits. Une adresse IPv6 en fait 128.",
    },
    en: {
      q: "How many bits long is an IPv4 address?",
      a: ["32 bits"],
      why: "An IPv4 address is 4 bytes, so 32 bits. An IPv6 address is 128 bits.",
    },
  }),
  typed({
    fr: {
      q: "Quel port TCP le protocole HTTPS utilise-t-il par défaut ?",
      a: ["443"],
      why: "HTTPS écoute sur le port 443, HTTP sur le port 80.",
    },
    en: {
      q: "Which TCP port does HTTPS use by default?",
      a: ["443"],
      why: "HTTPS listens on port 443, HTTP on port 80.",
    },
  }),
  typed({
    fr: {
      q: "Quel protocole attribue automatiquement une adresse IP aux machines d'un réseau ?",
      a: ["DHCP", "Dynamic Host Configuration Protocol"],
      why: "Le serveur DHCP prête une adresse, un masque, une passerelle et des serveurs DNS à chaque machine qui arrive.",
    },
    en: {
      q: "Which protocol hands out IP addresses automatically to the machines of a network?",
      a: ["DHCP", "Dynamic Host Configuration Protocol"],
      why: "The DHCP server leases an address, a mask, a gateway and DNS servers to each machine that joins.",
    },
  }),
  typed({
    fr: {
      q: "Quel équipement relie des réseaux différents et choisit le chemin des paquets ?",
      a: ["routeur"],
      why: "Le routeur travaille en couche 3 : il lit l'adresse IP de destination et transmet le paquet vers le bon réseau.",
    },
    en: {
      q: "Which device connects different networks and chooses the path of packets?",
      a: ["router"],
      why: "A router works at layer 3: it reads the destination IP address and forwards the packet to the right network.",
    },
  }),
  typed({
    fr: {
      q: "Quel protocole retrouve l'adresse MAC qui correspond à une adresse IP ?",
      a: ["ARP", "Address Resolution Protocol"],
      why: "ARP diffuse « qui a cette adresse IP ? » sur le réseau local, et la machine concernée répond avec son adresse MAC.",
    },
    en: {
      q: "Which protocol finds the MAC address that matches an IP address?",
      a: ["ARP", "Address Resolution Protocol"],
      why: "ARP broadcasts “who has this IP address?” on the local network, and the owner replies with its MAC address.",
    },
  }),
  typed({
    fr: {
      q: "Quelle commande vérifie qu'une machine répond, en lui envoyant des messages ICMP ?",
      a: ["ping"],
      why: "ping envoie des requêtes ICMP Echo et mesure le temps que met chaque réponse à revenir.",
    },
    en: {
      q: "Which command checks that a machine responds by sending it ICMP messages?",
      a: ["ping"],
      why: "ping sends ICMP Echo requests and measures how long each reply takes to come back.",
    },
  }),
  typed({
    fr: {
      q: "Quelle technique permet à plusieurs machines de partager une seule adresse IP publique ?",
      a: ["NAT", "traduction d'adresses", "traduction d'adresses réseau"],
      why: "Le routeur réécrit les adresses privées en son adresse publique et se souvient de qui a envoyé quoi.",
    },
    en: {
      q: "Which technique lets several machines share a single public IP address?",
      a: ["NAT", "Network Address Translation"],
      why: "The router rewrites private addresses to its public one and remembers who sent what.",
    },
  }),
  typed({
    fr: {
      q: "Quel équipement de couche 2 transmet les trames selon leur adresse MAC ?",
      a: ["commutateur", "switch"],
      why: "Le commutateur apprend quelle adresse MAC se trouve derrière chaque port et n'envoie la trame que là où il faut.",
    },
    en: {
      q: "Which layer 2 device forwards frames according to their MAC address?",
      a: ["switch", "network switch"],
      why: "A switch learns which MAC address sits behind each port and sends the frame only where it needs to go.",
    },
  }),
  picked({
    fr: {
      q: "Pourquoi un appel vidéo en direct préfère-t-il souvent UDP à TCP ?",
      options: [
        "Retransmettre un paquet perdu arriverait trop tard : mieux vaut l'ignorer",
        "UDP chiffre les données, contrairement à TCP",
        "UDP garantit l'ordre des paquets sans connexion préalable",
        "TCP ne peut pas transporter de flux audio ou vidéo",
      ],
      why: "En temps réel, une image en retard ne sert plus à rien. TCP bloquerait le flux pour retransmettre, alors qu'UDP continue.",
    },
    en: {
      q: "Why does a live video call often prefer UDP to TCP?",
      options: [
        "Retransmitting a lost packet would arrive too late: better to skip it",
        "UDP encrypts the data, unlike TCP",
        "UDP guarantees packet ordering with no prior connection",
        "TCP cannot carry audio or video streams",
      ],
      why: "In real time, a late frame is useless. TCP would stall the stream to retransmit, while UDP carries on.",
    },
  }),
  picked({
    fr: {
      q: "Que se passe-t-il quand le TTL d'un paquet IP atteint 0 ?",
      options: [
        "Le routeur le détruit et prévient l'émetteur par un message ICMP",
        "Le paquet est renvoyé à l'émetteur pour être réémis",
        "Le paquet est mis en attente jusqu'à ce qu'une route se libère",
        "Le TTL repart de sa valeur initiale au routeur suivant",
      ],
      why: "Chaque routeur décrémente le TTL. À zéro, le paquet est jeté, ce qui évite qu'il tourne sans fin, et un ICMP « Time Exceeded » est envoyé.",
    },
    en: {
      q: "What happens when the TTL of an IP packet reaches 0?",
      options: [
        "The router drops it and tells the sender with an ICMP message",
        "The packet is returned to the sender to be sent again",
        "The packet waits in a queue until a route frees up",
        "The TTL restarts from its initial value at the next router",
      ],
      why: "Each router decrements the TTL. At zero the packet is discarded, so it cannot loop forever, and an ICMP “Time Exceeded” is sent.",
    },
  }),
  picked({
    fr: {
      q: "À quoi sert un masque de sous-réseau ?",
      options: [
        "À séparer, dans une adresse IP, la partie réseau de la partie hôte",
        "À cacher l'adresse IP d'une machine aux autres réseaux",
        "À chiffrer les paquets échangés sur le réseau local",
        "À limiter le nombre de connexions simultanées d'une machine",
      ],
      why: "Les bits à 1 du masque désignent le réseau, les bits à 0 l'hôte. Deux machines sont sur le même réseau si leurs parties réseau sont égales.",
    },
    en: {
      q: "What is a subnet mask for?",
      options: [
        "To split an IP address into its network part and its host part",
        "To hide a machine's IP address from other networks",
        "To encrypt the packets exchanged on the local network",
        "To cap the number of simultaneous connections of a machine",
      ],
      why: "The 1 bits of the mask mark the network, the 0 bits the host. Two machines share a network when their network parts are equal.",
    },
  }),
];
