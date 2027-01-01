import type { Dictionary } from "../en";

export const organs: Dictionary["organs"] = {
  about: {
    cardiology: "Behandlung von Herz und Gefäßen, von verengten Arterien bis zu abgenutzten Klappen.",
    orthopedics: "Behandlung von Knochen, Gelenken und Bändern, zum Beispiel wenn Knie oder Hüfte abgenutzt sind.",
    oncology: "Krebsbehandlung, die Chirurgie, Onkologie und Strahlentherapie gemeinsam planen.",
    neurology: "Behandlung von Gehirn und Nerven, mit Operationen, die zuerst an Bildern geplant werden.",
    dental: "Vom einzelnen Implantat bis zum vollständigen Gebiss, in Etappen geplant.",
    "cosmetic-plastic-surgery": "Eingriffe, die das Aussehen verändern oder wiederherstellen, nach einem ehrlichen Gespräch darüber, was möglich ist.",
    fertility: "Hilfe auf dem Weg zu einer Schwangerschaft, mit klaren Auskünften zu Chancen und rechtlichen Regeln.",
    ophthalmology: "Behandlung von trüben Linsen und Fehlsichtigkeit, meist ohne Nacht im Krankenhaus.",
    gastroenterology: "Behandlung der Verdauungsorgane, oft durch kleine Schnitte.",
    "organ-transplantation": "Transplantationen, meist durch Lebendspende, nach Untersuchung beider Personen und behördlicher Genehmigung.",
    "spine-surgery": "Operationen an Bandscheiben und Wirbeln, wenn andere Behandlungen nicht genug geholfen haben.",
    "bariatric-surgery": "Operationen bei starkem Übergewicht, gefolgt von einer dauerhaften Umstellung der Ernährung.",
  },

  short: {
    dental: "Zahn\u00adbehandlungen",
    "cosmetic-plastic-surgery": "Plastische Chirurgie",
    fertility: "Kinderwunsch",
    ophthalmology: "Augen\u00adheilkunde",
    gastroenterology: "Gastro\u00adenterologie",
    "organ-transplantation": "Organ\u00adtrans\u00adplantation",
    "spine-surgery": "Wirbelsäulen\u00adchirurgie",
    "bariatric-surgery": "Adipositas\u00adchirurgie",
  },
  places: {
    heart: {
      arteries: { title: "Herzkranzgefäße", text: "Sie versorgen den Herzmuskel mit Blut. Ein Stent hält eine enge Arterie offen, ein Bypass leitet das Blut um sie herum." },
      valves: { title: "Herzklappen", text: "Vier Klappen halten den Blutstrom in einer Richtung. Eine abgenutzte Klappe kann repariert oder ersetzt werden." },
      aorta: { title: "Aorta", text: "Die größte Arterie des Körpers. Alles Blut, das die linke Herzhälfte auswirft, fließt durch sie." },
      muscle: { title: "Herzmuskel", text: "Er zieht sich etwa 100.000 Mal am Tag zusammen und bewegt rund 7.000 Liter Blut." },
    },
    brain: {
      cortex: { title: "Großhirnrinde", text: "In der gefalteten äußeren Schicht denken, sprechen und planen wir Bewegungen. Vor einer Tumoroperation wird sie genau vermessen." },
      deep: { title: "Tiefe Hirnkerne", text: "Kleine Zentren, die Bewegungen mitsteuern. Bei der tiefen Hirnstimulation senden dünne Elektroden ihnen sanfte Impulse." },
      cerebellum: { title: "Kleinhirn", text: "Es sorgt für fließende Bewegungen und hält den Körper im Gleichgewicht." },
    },
    spine: {
      disc: { title: "Bandscheibe", text: "Bandscheiben federn die Wirbel ab. Drückt ein Teil auf einen Nerv, wird er durch einen kleinen Schnitt entfernt." },
      vertebra: { title: "Wirbel", text: "Wirbel tragen das Gewicht des Körpers. Eine Versteifung verbindet zwei von ihnen, damit sie sich nicht mehr gegeneinander bewegen." },
      nerve: { title: "Nervenwurzel", text: "Nerven verlassen die Wirbelsäule zwischen den Wirbeln. Druck auf einen von ihnen kann Schmerzen bis ins Bein auslösen." },
    },
    stomach: {
      sleeve: { title: "Neuer Magen", text: "Nach der Operation bleibt ein schmaler Schlauch. Er fasst viel weniger Nahrung, deshalb ist man früher satt." },
      removed: { title: "Entfernter Teil", text: "Rund 80 Prozent des Magens werden entfernt. Dieser Schritt lässt sich nicht rückgängig machen." },
    },
    eye: {
      cornea: { title: "Hornhaut", text: "Das klare Fenster vorn am Auge. LASIK formt sie mit einem Laser, damit sich das Licht auf der Netzhaut trifft." },
      lens: { title: "Linse", text: "Beim Grauen Star ist die Linse trüb geworden. Sie wird durch eine klare künstliche ersetzt." },
      retina: { title: "Netzhaut", text: "Sie wandelt Licht in Signale um, die über den Sehnerv zum Gehirn gelangen." },
    },
    tooth: {
      implant: { title: "Implantat", text: "Eine kleine Schraube aus Titan ersetzt die Zahnwurzel. Über einige Monate wächst der Knochen an ihr fest." },
      crown: { title: "Krone", text: "Der sichtbare Teil. Farbe und Form werden an die Nachbarzähne angepasst." },
      tooth: { title: "Eigener Zahn", text: "Seine Wurzeln halten ihn im Kiefer. Eigene Zähne werden erhalten, wann immer es sinnvoll ist." },
    },
    kidney: {
      kidney: { title: "Niere", text: "Zwei Nieren reinigen den ganzen Tag das Blut. Eine einzelne gesunde Niere kann die Arbeit beider übernehmen." },
      inside: { title: "Im Inneren der Niere", text: "Etwa eine Million winziger Filter macht aus Abfallstoffen und überschüssigem Wasser Urin." },
      vessels: { title: "Nierengefäße", text: "Etwa ein Liter Blut fließt pro Minute durch die Nieren. Die Gefäße einer neuen Niere werden im Becken angeschlossen." },
    },
    liver: {
      liver: { title: "Leber", text: "Sie reinigt das Blut und hilft bei der Verdauung. Weil sie nachwächst, kann ein lebender Mensch einen Teil spenden." },
      gallbladder: { title: "Gallenblase", text: "Sie speichert Galle aus der Leber. Man kann gut ohne sie leben." },
      vessels: { title: "Gefäße und Gallengänge", text: "Bei einer Transplantation werden Gefäße und Gallengänge der neuen Leber mit denen des Körpers verbunden." },
    },
    digestion: {
      colon: { title: "Dickdarm", text: "Er entzieht der Nahrung Wasser. Ein erkrankter Teil lässt sich entfernen, und oft werden die gesunden Enden wieder verbunden." },
      gallbladder: { title: "Gallenblase", text: "Sie speichert Galle. Wenn Steine Beschwerden machen, wird sie meist durch kleine Schnitte entfernt." },
      liver: { title: "Leber", text: "Sie bildet die Galle, die Fett verdauen hilft, und verarbeitet, was der Darm aufnimmt." },
    },
    cell: {
      nucleus: { title: "Zellkern", text: "Er enthält die Gene. Krebs entsteht, wenn Veränderungen darin Zellen unkontrolliert teilen lassen." },
      receptor: { title: "Rezeptoren", text: "Sie empfangen Signale, zum Beispiel von Hormonen. Nach einer Brustoperation helfen Tests auf sie bei der weiteren Behandlung." },
      membrane: { title: "Zellmembran", text: "Diese dünne Hülle entscheidet, was in die Zelle hinein und was heraus darf." },
    },
    embryo: {
      embryo: { title: "Embryo", text: "Etwa drei Tage nach der Befruchtung hat er acht Zellen. Er kann in die Gebärmutter übertragen oder eingefroren werden." },
      shell: { title: "Schützende Hülle", text: "Sie umgibt die Eizelle. Der Embryo verlässt sie, bevor er sich in der Gebärmutter einnistet." },
      sperm: { title: "Samenzellen", text: "Eine von ihnen muss in die Eizelle gelangen. Wenn nötig, wird sie im Labor direkt eingesetzt." },
    },
    skin: {
      hair: { title: "Haar", text: "Bei einer Haartransplantation ziehen Wurzeln vom Hinterkopf an Stellen um, an denen das Haar dünn geworden ist." },
      root: { title: "Haarwurzel", text: "Jede Wurzel bildet in Zyklen neues Haar. Verpflanzte Wurzeln wachsen am neuen Ort meist weiter." },
      surface: { title: "Haut", text: "Die äußere Schicht erneuert sich etwa einmal im Monat und schützt, was darunter liegt." },
    },
    knee: {
      cartilage: { title: "Knorpel", text: "Diese glatte Schicht lässt die Knochen gleiten. Ist sie abgenutzt, kann eine künstliche Oberfläche sie ersetzen." },
      ligament: { title: "Kreuzband", text: "Es hält das Knie stabil. Ein gerissenes Band wird mit einer Sehne ersetzt, oft aus dem eigenen Bein." },
      meniscus: { title: "Meniskus", text: "Zwei halbmondförmige Polster fangen Stöße zwischen Oberschenkel und Schienbein ab." },
    },
    hip: {
      joint: { title: "Künstliches Gelenk", text: "Eine neue Kugel dreht sich in einer neuen Pfanne. Zusammen ersetzen sie die abgenutzten Flächen der Hüfte." },
      stem: { title: "Schaft", text: "Ein Schaft aus Metall hält die Kugel im Oberschenkelknochen. Der Knochen wächst an ihm fest, oder Zement hält ihn." },
      pelvis: { title: "Becken", text: "Die Pfanne sitzt im Becken, das bei jedem Schritt den Oberkörper trägt." },
    },
  },
};

export const stage: Dictionary["stage"] = {
  choose: "Fachgebiet wählen",
  invite: "Sehen Sie, was behandelt wird, was es in Indien üblicherweise kostet und mit wem Sie zuerst sprechen können.",
  model: "Interaktives 3D-Modell: {name}",
  drag: "Ziehen zum Drehen",
  left: "Nach links drehen",
  right: "Nach rechts drehen",
  pause: "Alle Bewegungen anhalten",
  play: "Bewegungen wieder starten",
  treatments: "Behandlungen",
  stay: "In Indien",
  talk: "Zuerst mit Fachärzten sprechen",
  allDoctors: "Alle Ärzte",
  more: "Mehr zu dieser Behandlung",
  note: "Allgemeine Information, keine medizinische Beratung",
};
