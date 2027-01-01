"""Finds the best FAQ or treatment entry for a question. Simple word statistics, no model."""

import math
import re

from app.schemas import Knowledge
from app.services import catalogue
from app.services.words import STOPWORDS, contains, normalize, stem, tokens

# English search words for terms of the other languages of the website
GLOSSARY: dict[str, str] = {
    "visum": "visa", "تاشيره": "visa", "فيزا": "visa",
    "cout": "price", "couts": "price", "prix": "price", "tarif": "price", "combien": "price", "cher": "price", "devis": "quotation",
    "kosten": "price", "kostet": "price", "preis": "price", "preise": "price", "teuer": "price", "kostenvoranschlag": "quotation",
    "تكلفه": "price", "سعر": "price", "اسعار": "price", "تكاليف": "price", "عرض": "quotation",
    "facture": "bill", "rechnung": "bill", "فاتوره": "bill", "frais": "fee charge", "gebuhr": "fee charge", "gebuhren": "fee charge", "رسوم": "fee charge",
    "medecin": "doctor", "medecins": "doctor", "docteur": "doctor", "chirurgien": "doctor", "arzt": "doctor", "arzte": "doctor", "arztin": "doctor", "chirurg": "doctor",
    "طبيب": "doctor", "اطباء": "doctor", "دكتور": "doctor", "جراح": "doctor",
    "hopital": "hospital", "hopitaux": "hospital", "clinique": "hospital", "krankenhaus": "hospital", "krankenhauser": "hospital", "klinik": "hospital", "kliniken": "hospital",
    "مستشفي": "hospital", "مستشفيات": "hospital", "هند": "india", "indien": "india", "inde": "india", "علاج": "treatment", "طبيه": "medical", "رويه": "see",
    "voir": "see", "sehen": "see", "sees": "see", "medical": "medical", "traitement": "treatment", "behandlung": "treatment", "سفر": "travel", "voyage": "travel", "reise": "travel",
    "dossier": "medical records", "dossiers": "medical records", "documents": "medical records files", "unterlagen": "medical records files", "akte": "medical records", "befunde": "medical records",
    "dokumente": "medical records files", "مستندات": "medical records files", "وثايق": "medical records files", "ملفات": "files", "ملف": "files medical records", "تقارير": "medical records", "سجلات": "medical records",
    "passeport": "passport", "reisepass": "passport", "pass": "passport", "جواز": "passport",
    "famille": "family member travel", "accompagnant": "family member travel", "accompagner": "family member travel", "mari": "family member travel", "femme": "family member travel",
    "familie": "family member travel", "begleitperson": "family member travel", "begleitung": "family member travel", "begleiten": "family member travel", "frau": "family member travel", "mann": "family member travel",
    "عايله": "family member travel", "مرافق": "family member travel", "زوجتي": "family member travel", "زوجي": "family member travel",
    "wife": "family member travel", "husband": "family member travel", "companion": "family member travel", "daughter": "family member travel", "son": "family member travel", "mother": "family member travel",
    "accompany": "family member travel",
    "ترافقني": "family member travel",
    "mitkommen": "travel",
    "venir": "travel",
    "ruckkehr": "home go after",
    "ruckreise": "home go after",
    "heimkehr": "home go after",
    "payer": "pay",
    "paie": "pay",
    "paiement": "pay",
    "payment": "pay",
    "payments": "pay",
    "zahlen": "pay",
    "bezahlen": "pay",
    "zahle": "pay",
    "bezahle": "pay",
    "regler": "pay",
    "zahlung": "pay",
    "دفع": "pay",
    "ادفع": "pay",
    "translate": "translation",
    "translator": "translation",
    "interpreter": "translation",
    "traduction": "translation",
    "traducteur": "translation",
    "interprete": "translation",
    "ubersetzung": "translation",
    "ubersetzer": "translation",
    "ubersetzen": "translation",
    "dolmetscher": "translation",
    "ترجمه": "translation",
    "مترجم": "translation",
    "language": "translation language", "languages": "translation language", "langue": "translation language", "langues": "translation language", "sprache": "translation language", "sprachen": "translation language", "لغه": "translation language", "لغات": "translation language",
    "english": "translation language", "french": "translation language", "german": "translation language", "arabic": "translation language", "francais": "translation language", "anglais": "translation language", "arabe": "translation language", "allemand": "translation language",
    "deutsch": "translation language", "englisch": "translation language", "arabisch": "translation language", "franzosisch": "translation language", "عربيه": "translation language", "انجليزيه": "translation language", "فرنسيه": "translation language",
    "safe": "check verified", "safety": "check verified", "trust": "check verified", "reliable": "check verified", "fiable": "check verified", "confiance": "check verified", "sicher": "check verified", "vertrauen": "check verified", "امن": "check verified", "موثوق": "check verified",
    "monnaie": "currency", "devise": "currency", "wahrung": "currency", "عمله": "currency",
    "duree": "duration", "temps": "duration", "rester": "stay india", "sejour": "stay india", "aufenthalt": "stay india", "bleiben": "stay india", "dauert": "duration", "مده": "duration", "وقت": "duration", "يستغرق": "duration", "تستغرق": "duration", "اقامه": "stay india", "البقاء": "stay india",
    "retour": "home go after", "suivi": "home go after", "nachsorge": "home go after", "danach": "home go after", "متابعه": "home go after", "العوده": "home go after", "aftercare": "home go after", "followup": "home go after",
    "securite": "protected files", "donnees": "medical records files protected", "confidentialite": "medical records", "datenschutz": "medical records files protected", "daten": "medical records files",
    "خصوصيه": "medical records", "بيانات": "medical records files", "privacy": "medical records", "private": "medical records", "secure": "protected files", "encrypted": "protected files",
    "verify": "check verified", "verifier": "check verified", "verifies": "check verified", "gepruft": "check verified", "prufen": "check verified", "accreditation": "check verified accreditation", "akkreditiert": "check verified accreditation", "اعتماد": "check verified accreditation",
    "quote": "quotation", "estimate": "quotation price", "cost": "price", "costs": "price", "expensive": "price", "cheap": "price", "charge": "charge fee", "commission": "fee charge",
    "video": "speak doctor before travel", "appel": "speak doctor before travel", "parler": "speak doctor before travel", "sprechen": "speak doctor before travel", "videogesprach": "speak doctor before travel",
    "التحدث": "speak doctor before travel", "استشاره": "speak doctor before travel", "talk": "speak", "call": "speak", "consultation": "speak doctor before travel",
    "accommodation": "rooms near hospital family", "hotel": "rooms near hospital family", "unterkunft": "rooms near hospital family", "logement": "rooms near hospital family", "hebergement": "rooms near hospital family", "فندق": "rooms near hospital family",
    "hotels": "rooms near hospital family", "card": "card pay", "carte": "card pay", "karte": "card pay", "kreditkarte": "card pay", "بطاقه": "card pay",
    "virement": "bank transfer pay", "uberweisung": "bank transfer pay", "uberweisen": "bank transfer pay", "تحويل": "bank transfer pay",
    "vol": "flight", "vols": "flight", "avion": "flight", "flug": "flight", "fluge": "flight", "طيران": "flight",
    "car": "driver", "pick": "driver", "taxi": "driver", "airport": "driver", "pickup": "driver", "aeroport": "driver", "chauffeur": "driver", "flughafen": "driver", "fahrer": "driver", "مطار": "driver", "سايق": "driver",
    "rupees": "currency", "dollars": "currency", "euros": "currency", "pounds": "currency", "suitable": "suitable", "geeignet": "suitable",
}  # fmt: skip

# These phrases consist of function words only, so each gets a word that can be searched
_PHRASES = {
    "how long": "duration",
    "combien de temps": "duration",
    "wie lange": "duration",
    "sign up": "register",
    **dict.fromkeys(
        (
            "who are you",
            "what do you do",
            "qui etes vous",
            "que faites vous",
            "wer sind sie",
            "wer seid ihr",
            "was machen sie",
            "was macht ihr",
            "من انتم",
            "ماذا تفعلون",
        ),
        "carevoyage",
    ),
}

# These words ask how everything goes and say nothing about a topic
JOURNEY_WORDS = frozenset(
    normalize(
        """work works working process step steps start started starting begin beginning proceed
        marche fonctionne fonctionnement étape étapes déroulement déroule commence commencer démarrer processus parcours
        funktioniert ablauf abläuft läuft ab schritt schritte beginne beginnen beginnt anfangen starte starten prozess vorgehen
        يعمل تعمل تعملون نعمل خطوات الخطوات خطوة الخطوة أبدأ نبدأ تبدأ البداية"""
    ).split()
)
HELP_WORDS = frozenset(normalize("help aide aider hilfe helfen مساعدة مساعدتي تساعدوني").split())
_POLITE = frozenset(normalize("good morning afternoon evening day bye hey ok okay great guten tag morgen abend صباح مساء الخير").split())
# Nearly every entry is about these, so on their own they choose none
_EVERYWHERE = frozenset({"treatment", "india", "medical"})

COST_WORDS = (
    "cost",
    "costs",
    "price",
    "prices",
    "how much",
    "save",
    "savings",
    "expensive",
    "cheap",
    "cheaper",
    "cheapest",
    "affordable",
    "cout",
    "coute",
    "couter",
    "prix",
    "combien",
    "cher",
    "economiser",
    "tarif",
    "kosten",
    "kostet",
    "preis",
    "teuer",
    "gunstig",
    "gunstiger",
    "sparen",
    "billig",
    "billiger",
    "wie viel",
    "تكلفة",
    "سعر",
    "كم يكلف",
    "كم تكلف",
    "بكم",
    "تكاليف",
    "رخيص",
    "ارخص",
)
_COST_PARTS = frozenset(part for phrase in COST_WORDS for part in normalize(phrase).split())
_OTHER_TOPICS = (
    *("visa", "visum", "فيزا", "تأشيرة"),
    *("passport", "passeport", "reisepass", "جواز"),
    *("hotel", "hotels", "unterkunft", "logement", "فندق"),
    *("family", "famille", "familie", "عائلة"),
    *("currency", "devise", "wahrung", "عملة"),
    *("insurance", "assurance", "versicherung", "تأمين"),
    *("records", "follow up", "after i go home"),
)

MINIMUM = 0.3
"""Share of the question's weight that an entry must cover. Below this an honest 'I do not know' is better."""


# Without its accent sûr, "safe", would be sur, "on"
_SAFE = re.compile(r"\bsûre?s?\b", re.IGNORECASE)


def _plain(text: str) -> str:
    text = f" {normalize(_SAFE.sub('safe', text))} "
    for phrase, word in _PHRASES.items():
        text = text.replace(f" {phrase} ", f" {word} ")
    return text.strip()


def content_words(question: str) -> list[str]:
    """The words that carry the meaning. "C'est cher" leaves a single letter that does not."""
    return [w for w in _plain(question).split() if w not in STOPWORDS and len(w) > 1]


def is_small_talk(question: str) -> bool:
    """A greeting, a thank you or a call for help: nothing is left once the function words are gone."""
    return all(w in HELP_WORDS or w in _POLITE for w in content_words(question))


def asks_about_cost(question: str) -> bool:
    text = _plain(question)
    return any(contains(text, w) for w in COST_WORDS)


def has_other_topic(question: str) -> bool:
    text = normalize(question)
    return any(contains(text, w) for w in _OTHER_TOPICS)


def treatment_entry(question: str, entries: list[Knowledge]) -> Knowledge | None:
    """The treatment the visitor names, if it is exactly one."""
    by_slug = {k.link.rsplit("/", 1)[-1]: k for k in entries if k.link.startswith("/treatments/")}
    named = catalogue.named_treatments(question, set(by_slug))
    return by_slug[named[0]] if len(named) == 1 else None


def best(question: str, entries: list[Knowledge]) -> Knowledge | None:
    if not entries:
        return None
    groups = _search_words(question)
    if not groups:
        return None
    # "A link that stops working" must not answer "How does the payment work?"
    documents = [(set(tokens(_plain(k.title))) - _NO_TOPIC, set(tokens(_plain(k.text))) - _NO_TOPIC) for k in entries]
    frequency: dict[str, int] = {}
    for title, text in documents:
        for word in title | text:
            frequency[word] = frequency.get(word, 0) + 1

    def weight(word: str) -> float:
        return math.log(1 + len(entries) / (1 + frequency.get(word, 0)))

    # A foreign word stands for several English ones. Each group counts once, with its best translation.
    total = sum(max(weight(w) for w in group) for group in groups)
    ranked = []
    for entry, (title, text) in zip(entries, documents, strict=True):
        score = 0.0
        if not any(w in title or w in text for group in groups for w in group if w not in _EVERYWHERE):
            continue
        for group in groups:
            hits = [weight(w) * (1.0 if w in title else 0.55 if w in text else 0.0) for w in group]
            score += sum(hits) / max(1, sum(1 for h in hits if h) or 1) if any(hits) else 0.0
            score += 0.15 * sum(1 for h in hits if h)
        asked = {w for group in groups for w in group}
        # Between equal entries the one wins whose title is about nothing else
        ranked.append((score / total, len(title & asked) / max(1, len(title)), entry))
    if not ranked:
        return None
    score, _, entry = max(ranked, key=lambda r: r[0] + 0.1 * r[1])
    return entry if score >= MINIMUM else None


def forms(word: str) -> list[str]:
    """The word itself and its singular or, in Arabic, the word without attached article, preposition or possessive ending."""
    if not re.search(r"[\u0600-\u06ff]", word):
        return [word, stem(word)]
    bare = re.sub(r"^(?:وال|بال|لل|ال|و|ل|ب)(?=.{3})", "", word)
    # عائلتي, "my family", comes from عائلة
    family = [re.sub(r"ت(?:نا|ي|ك|ه)$", "ه", w) for w in (word, bare)]
    return [word, bare, *family, *(w[: -len(end)] for w in (word, bare) for end in ("نا", "ي", "ك", "ه") if w.endswith(end) and len(w) > 4)]


_NO_TOPIC = frozenset(stem(w) for w in JOURNEY_WORDS)


def _search_words(question: str) -> list[list[str]]:
    groups = []
    # "How much is the visa?" is about the visa
    ignored = STOPWORDS | HELP_WORDS | {"someone", "somebody", "jemand"} | (_COST_PARTS if has_other_topic(question) else frozenset())
    for raw in _plain(question).split():
        if raw in ignored:
            continue
        translated = next((GLOSSARY[form] for form in forms(raw) if form in GLOSSARY), None)
        # All words about the journey count as one word that no entry contains
        words = ["work"] if raw in JOURNEY_WORDS else [stem(w) for w in translated.split()] if translated else tokens(raw)
        if words and words not in groups:
            groups.append(words)
    return groups
