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
    "monnaie": "currency", "devise": "currency", "wahrung": "currency", "عمله": "currency",
    "duree": "stay india treatment", "rester": "stay india", "sejour": "stay india", "aufenthalt": "stay india", "bleiben": "stay india", "dauert": "stay india", "مده": "stay india", "البقاء": "stay india",
    "retour": "home go after", "suivi": "home go after", "nachsorge": "home go after", "danach": "home go after", "متابعه": "home go after", "العوده": "home go after", "aftercare": "home go after", "followup": "home go after",
    "securite": "protected files", "donnees": "medical records files protected", "confidentialite": "medical records", "datenschutz": "medical records files protected", "daten": "medical records files",
    "خصوصيه": "medical records", "بيانات": "medical records files", "privacy": "medical records", "private": "medical records", "secure": "protected files", "encrypted": "protected files",
    "verify": "check verified", "verifier": "check verified", "verifies": "check verified", "gepruft": "check verified", "prufen": "check verified", "accreditation": "check verified accreditation", "akkreditiert": "check verified accreditation", "اعتماد": "check verified accreditation",
    "quote": "quotation", "estimate": "quotation price", "cost": "price", "costs": "price", "expensive": "price", "cheap": "price", "charge": "charge fee", "commission": "fee charge",
    "video": "speak doctor before travel", "appel": "speak doctor before travel", "parler": "speak doctor before travel", "sprechen": "speak doctor before travel", "videogesprach": "speak doctor before travel",
    "التحدث": "speak doctor before travel", "استشاره": "speak doctor before travel", "talk": "speak", "call": "speak", "consultation": "speak doctor before travel",
    "accommodation": "rooms near hospital family", "hotel": "rooms near hospital family", "unterkunft": "rooms near hospital family", "logement": "rooms near hospital family", "hebergement": "rooms near hospital family", "فندق": "rooms near hospital family", "اقامه": "stay india",
    "rupees": "currency", "dollars": "currency", "euros": "currency", "pounds": "currency", "suitable": "suitable", "geeignet": "suitable",
}  # fmt: skip

COST_WORDS = (
    "cost",
    "costs",
    "price",
    "prices",
    "how much",
    "expensive",
    "cheaper",
    "cout",
    "coute",
    "couter",
    "prix",
    "combien",
    "cher",
    "tarif",
    "kosten",
    "kostet",
    "preis",
    "teuer",
    "wie viel",
    "تكلفة",
    "سعر",
    "كم يكلف",
    "كم تكلف",
    "بكم",
    "تكاليف",
)
_OTHER_TOPICS = ("visa", "visum", "فيزا", "passport", "hotel", "family", "records", "currency", "insurance", "follow up", "after i go home")

MINIMUM = 0.3
"""Share of the question's weight that an entry must cover. Below this an honest 'I do not know' is better."""


def is_small_talk(question: str) -> bool:
    """A greeting or a thank you: nothing is left once the function words are gone."""
    return not [
        t for t in tokens(question) if t not in {"thank", "good", "morning", "evening", "day", "bye", "hey", "guten", "tag", "bonsoir"}
    ]


def asks_about_cost(question: str) -> bool:
    text = normalize(question)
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
    documents = [(set(tokens(k.title)), set(tokens(k.text))) for k in entries]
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
        for group in groups:
            hits = [weight(w) * (1.0 if w in title else 0.55 if w in text else 0.0) for w in group]
            score += sum(hits) / max(1, sum(1 for h in hits if h) or 1) if any(hits) else 0.0
            score += 0.15 * sum(1 for h in hits if h)
        asked = {w for group in groups for w in group}
        # Between equal entries the one wins whose title is about nothing else
        ranked.append((score / total, len(title & asked) / max(1, len(title)), entry))
    score, _, entry = max(ranked, key=lambda r: r[0] + 0.1 * r[1])
    return entry if score >= MINIMUM else None


def _forms(word: str) -> list[str]:
    """The word itself and, in Arabic, the word without attached article, preposition or possessive ending."""
    if not re.search(r"[\u0600-\u06ff]", word):
        return [word]
    bare = re.sub(r"^(?:وال|بال|لل|ال|و|ل|ب)(?=.{3})", "", word)
    # عائلتي, "my family", comes from عائلة
    family = [re.sub(r"ت(?:نا|ي|ك|ه)$", "ه", w) for w in (word, bare)]
    return [word, bare, *family, *(w[: -len(end)] for w in (word, bare) for end in ("نا", "ي", "ك", "ه") if w.endswith(end) and len(w) > 4)]


def _search_words(question: str) -> list[list[str]]:
    groups = []
    for raw in normalize(question).split():
        if raw in STOPWORDS:
            continue
        translated = next((GLOSSARY[form] for form in _forms(raw) if form in GLOSSARY), None)
        words = [stem(w) for w in translated.split()] if translated else tokens(raw)
        if words and words not in groups:
            groups.append(words)
    return groups
