import type { Dictionary } from "../en";

export const organs: Dictionary["organs"] = {
  about: {
    cardiology: "Soins du cœur et de ses vaisseaux, des artères rétrécies aux valves usées.",
    orthopedics: "Soins des os, des articulations et des ligaments, par exemple lorsqu’un genou ou une hanche est usé.",
    oncology: "Des soins contre le cancer que chirurgie, oncologie et radiothérapie planifient ensemble.",
    neurology: "Soins du cerveau et des nerfs, avec des opérations d’abord préparées sur imagerie.",
    dental: "D’un seul implant à une dentition complète, par étapes.",
    "cosmetic-plastic-surgery": "Des opérations qui modifient ou restaurent l’apparence, après un échange honnête sur ce qui est possible.",
    fertility: "Une aide sur le chemin de la grossesse, avec des informations claires sur les chances et les règles légales.",
    ophthalmology: "Soins des cristallins opaques et des troubles de la vue, le plus souvent sans nuit à l’hôpital.",
    gastroenterology: "Soins des organes digestifs, souvent par de petites incisions.",
    "organ-transplantation": "Des greffes, le plus souvent avec donneur vivant, après examen des deux personnes et accord officiel.",
    "spine-surgery": "Opérations des disques et des vertèbres lorsque les autres traitements n’ont pas suffi.",
    "bariatric-surgery": "Opérations contre l’obésité sévère, suivies d’un changement durable de l’alimentation.",
  },

  short: {
    dental: "Soins dentaires",
    "cosmetic-plastic-surgery": "Chirurgie esthétique",
    fertility: "Fertilité",
    ophthalmology: "Ophtalmologie",
    gastroenterology: "Gastro-entérologie",
    "organ-transplantation": "Greffes d’organes",
    "spine-surgery": "Chirurgie du dos",
    "bariatric-surgery": "Chirurgie de l’obésité",
  },
  places: {
    heart: {
      arteries: { title: "Artères coronaires", text: "Elles alimentent le muscle du cœur en sang. Un stent garde ouverte une artère rétrécie, un pontage la contourne." },
      valves: { title: "Valves cardiaques", text: "Quatre valves font circuler le sang dans un seul sens. Une valve usée peut être réparée ou remplacée." },
      aorta: { title: "Aorte", text: "La plus grande artère du corps. Tout le sang éjecté par le côté gauche du cœur y passe." },
      muscle: { title: "Muscle cardiaque", text: "Il se contracte environ 100 000 fois par jour et déplace près de 7 000 litres de sang." },
    },
    brain: {
      cortex: { title: "Cortex cérébral", text: "Dans cette couche plissée, nous pensons, parlons et préparons nos gestes. On la cartographie avant de retirer une tumeur." },
      deep: { title: "Noyaux profonds", text: "De petits centres qui aident à contrôler les gestes. La stimulation profonde leur envoie de légères impulsions." },
      cerebellum: { title: "Cervelet", text: "Il rend les mouvements fluides et maintient l’équilibre." },
    },
    spine: {
      disc: { title: "Disque", text: "Les disques amortissent les vertèbres. La partie qui appuie sur un nerf est retirée par une petite incision." },
      vertebra: { title: "Vertèbre", text: "Les vertèbres portent le poids du corps. Une arthrodèse en réunit deux pour qu’elles ne bougent plus l’une contre l’autre." },
      nerve: { title: "Racine nerveuse", text: "Les nerfs quittent la colonne entre les vertèbres. Une pression sur l’un d’eux peut provoquer une douleur dans la jambe." },
    },
    stomach: {
      sleeve: { title: "Nouvel estomac", text: "Après l’opération, il reste un tube étroit. Il contient bien moins de nourriture, on est donc rassasié plus tôt." },
      removed: { title: "Partie retirée", text: "Environ 80 pour cent de l’estomac sont retirés. Cette étape est définitive." },
    },
    eye: {
      cornea: { title: "Cornée", text: "La fenêtre transparente de l’œil. Le LASIK la remodèle au laser pour que la lumière converge sur la rétine." },
      lens: { title: "Cristallin", text: "La cataracte est un cristallin devenu opaque. Il est remplacé par une lentille artificielle claire." },
      retina: { title: "Rétine", text: "Elle transforme la lumière en signaux, que le nerf optique conduit au cerveau." },
    },
    tooth: {
      implant: { title: "Implant", text: "Une petite vis en titane remplace la racine. En quelques mois, l’os se soude à elle." },
      crown: { title: "Couronne", text: "La partie visible. Sa couleur et sa forme sont accordées aux dents voisines." },
      tooth: { title: "Dent naturelle", text: "Ses racines la tiennent dans la mâchoire. On conserve les dents naturelles chaque fois que cela a du sens." },
    },
    kidney: {
      kidney: { title: "Rein", text: "Deux reins nettoient le sang toute la journée. Un seul rein sain peut faire le travail des deux." },
      inside: { title: "À l’intérieur du rein", text: "Environ un million de filtres minuscules transforment les déchets et l’eau en trop en urine." },
      vessels: { title: "Vaisseaux du rein", text: "Environ un litre de sang traverse les reins chaque minute. Les vaisseaux d’un nouveau rein sont raccordés dans le bassin." },
    },
    liver: {
      liver: { title: "Foie", text: "Il nettoie le sang et aide à digérer. Comme il repousse, une personne vivante peut en donner une partie." },
      gallbladder: { title: "Vésicule biliaire", text: "Elle stocke la bile du foie. On peut très bien vivre sans elle." },
      vessels: { title: "Vaisseaux et voies biliaires", text: "Lors d’une greffe, les vaisseaux et les voies biliaires du nouveau foie sont reliés à ceux du corps." },
    },
    digestion: {
      colon: { title: "Gros intestin", text: "Il absorbe l’eau des aliments. On peut retirer une partie malade et souvent relier les extrémités saines." },
      gallbladder: { title: "Vésicule biliaire", text: "Elle stocke la bile. Si des calculs posent problème, on la retire en général par de petites incisions." },
      liver: { title: "Foie", text: "Il produit la bile qui aide à digérer les graisses et traite ce que l’intestin absorbe." },
    },
    cell: {
      nucleus: { title: "Noyau de la cellule", text: "Il contient les gènes. Le cancer commence quand leurs modifications font se diviser les cellules sans contrôle." },
      receptor: { title: "Récepteurs", text: "Ils reçoivent des signaux, par exemple des hormones. Après une opération du sein, leur analyse guide la suite du traitement." },
      membrane: { title: "Membrane cellulaire", text: "Cette fine enveloppe décide de ce qui entre dans la cellule et de ce qui en sort." },
    },
    embryo: {
      embryo: { title: "Embryon", text: "Environ trois jours après la fécondation, il compte huit cellules. Il peut être transféré dans l’utérus ou congelé." },
      shell: { title: "Enveloppe protectrice", text: "Elle entoure l’ovule. L’embryon la quitte avant de s’installer dans l’utérus." },
      sperm: { title: "Spermatozoïdes", text: "L’un d’eux doit entrer dans l’ovule. Si nécessaire, le laboratoire l’y injecte directement." },
    },
    skin: {
      hair: { title: "Cheveu", text: "Lors d’une greffe, des racines de l’arrière de la tête sont déplacées là où les cheveux se sont éclaircis." },
      root: { title: "Racine du cheveu", text: "Chaque racine produit de nouveaux cheveux par cycles. Une fois greffée, elle continue en général de pousser." },
      surface: { title: "Peau", text: "La couche extérieure se renouvelle environ une fois par mois et protège ce qui se trouve dessous." },
    },
    knee: {
      cartilage: { title: "Cartilage", text: "Cette couche lisse fait glisser les os. Lorsqu’elle est usée, une surface artificielle peut la remplacer." },
      ligament: { title: "Ligament croisé", text: "Il stabilise le genou. S’il est rompu, on le reconstruit avec un tendon, souvent pris dans la jambe du patient." },
      meniscus: { title: "Ménisque", text: "Deux coussinets en croissant amortissent les chocs entre le fémur et le tibia." },
    },
    hip: {
      joint: { title: "Articulation artificielle", text: "Une nouvelle bille tourne dans une nouvelle cupule. Ensemble, elles remplacent les surfaces usées de la hanche." },
      stem: { title: "Tige", text: "Une tige en métal tient la bille dans le fémur. L’os se soude à elle, ou un ciment la maintient." },
      pelvis: { title: "Bassin", text: "La cupule se trouve dans le bassin, qui porte le haut du corps à chaque pas." },
    },
  },
};

export const stage: Dictionary["stage"] = {
  choose: "Choisissez une spécialité",
  invite: "Découvrez ce qui est soigné, ce que cela coûte en général en Inde et à qui vous pouvez parler d’abord.",
  model: "Modèle 3D interactif : {name}",
  drag: "Glissez pour tourner",
  left: "Tourner à gauche",
  right: "Tourner à droite",
  pause: "Arrêter tous les mouvements",
  play: "Relancer les mouvements",
  treatments: "Traitements",
  stay: "En Inde",
  talk: "Parlez d’abord à un spécialiste",
  allDoctors: "Tous les médecins",
  more: "En savoir plus sur ce traitement",
  note: "Information générale, pas un avis médical",
};
