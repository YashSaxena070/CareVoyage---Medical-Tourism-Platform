"""Removes direct identifiers before any text leaves this service."""

import re
from collections import Counter
from dataclasses import dataclass, field

MARK = re.compile(r"\[(?:NAME|EMAIL|PHONE|ID|DATE OF BIRTH|ADDRESS|LINK|CARD)\]")

# A name ends where the next label of the form begins
_WORD = r"(?!(?:date|dob|born|age|sex|gender|mrn|id|address|report|geb|geburtsdatum|geschlecht|sexe|n[ée]e?)\b)[^\W\d_][\w'’.-]*"
_NAME = rf"{_WORD}(?:[ \t]+{_WORD}){{0,4}}"
_LABEL_NAME = r"(?:patient(?:in|e)?(?:'s)?(?:[ \t]*(?:name|nom))?|full name|surname|first name|last name|family name|given name|name|nom|pr[ée]nom|vorname|nachname|اسم المريض|المريض|الاسم)"
_LABEL_ID = r"(?:mrn|patient (?:id|no\.?|number)|hospital (?:no\.?|number)|nhs (?:no\.?|number)|medical record (?:no\.?|number)|passport(?: (?:no\.?|number))?|national id|id (?:no\.?|number)|ssn|insurance (?:no\.?|number)|versichertennummer|patientennummer|num[ée]ro (?:de )?(?:patient|dossier|s[ée]curit[ée] sociale)|reisepass(?:nummer)?|passeport|رقم الجواز|رقم الهوية|رقم الملف)"
_LABEL_BIRTH = (
    r"(?:date of birth|dob|d\.o\.b\.?|born(?: on)?|geburtsdatum|geb\.?|geboren(?: am)?|date de naissance|n[ée]e? le|تاريخ الميلاد)"
)
_LABEL_ADDRESS = r"(?:home address|address|adresse|anschrift|wohnhaft|العنوان)"

_RULES: tuple[tuple[str, re.Pattern[str], str], ...] = (
    ("LINK", re.compile(r"\bhttps?://\S+|\bwww\.\S+", re.I), "[LINK]"),
    ("EMAIL", re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+"), "[EMAIL]"),
    (
        "DATE OF BIRTH",
        re.compile(rf"({_LABEL_BIRTH}\s*[:.\-]?\s*)[\d./-]+(?:\s+[^\W\d_]+\.?\s+\d{{2,4}})?(?:[^\W\d_]+\s+\d{{1,2}},?\s+\d{{4}})?", re.I),
        r"\1[DATE OF BIRTH]",
    ),
    ("ID", re.compile(rf"({_LABEL_ID}\s*[:#.\-]?\s*)(?=[\w-]*\d)[A-Z0-9][A-Z0-9/ -]{{3,24}}", re.I), r"\1[ID]"),
    ("ADDRESS", re.compile(rf"({_LABEL_ADDRESS}\s*:\s*)[^\n]+", re.I), r"\1[ADDRESS]"),
    ("NAME", re.compile(rf"((?:^|\n|[|;,])[ \t]*{_LABEL_NAME}[ \t]*[:=][ \t]*){_NAME}", re.I), r"\1[NAME]"),
    # Only the titles ignore upper and lower case. The name after them has to start with a capital.
    (
        "NAME",
        re.compile(
            r"\b((?i:mr|mrs|ms|miss|mx|dr|prof|herr|frau|monsieur|madame|mme|mlle|dott|sheikh)\.?[ \t]+)(?!\[)[A-ZÀ-Þ][\w'’-]+(?:[ \t]+[A-ZÀ-Þ][\w'’.-]+){0,3}"
        ),
        r"\1[NAME]",
    ),
    (
        "NAME",
        re.compile(
            r"\b((?i:my name is|i am called|je m'appelle|je m’appelle|ich hei(?:ß|ss)e|mein name ist|اسمي)\s+)[^\W\d_][\w'’-]*(?:[ \t]+[A-ZÀ-Þ\u0600-\u06ff][\w'’-]+){0,3}"
        ),
        r"\1[NAME]",
    ),
    ("CARD", re.compile(r"\b(?:\d[ -]?){13,19}\b"), "[CARD]"),
    ("ID", re.compile(r"\b[A-Z]{1,3}\d{6,9}\b"), "[ID]"),
    ("ID", re.compile(r"\b\d{3}-\d{2}-\d{4}\b"), "[ID]"),
    ("PHONE", re.compile(r"(?<![\w.])(?:\+|00)\d[\d ().-]{7,17}\d"), "[PHONE]"),
    (
        "PHONE",
        re.compile(
            r"((?:phone|tel|telephone|mobile|telefon|t[ée]l[ée]phone|fax|whatsapp|هاتف|جوال)\.?\s*[:.]?\s*)\(?\d[\d ().-]{6,17}\d", re.I
        ),
        r"\1[PHONE]",
    ),
)


@dataclass(frozen=True)
class Redacted:
    text: str
    counts: dict[str, int] = field(default_factory=dict)


def redact(text: str) -> Redacted:
    """Names found next to a label are also removed wherever they appear again."""
    counts: Counter[str] = Counter()
    names: set[str] = set()
    for kind, pattern, replacement in _RULES:
        if kind == "NAME":
            for match in pattern.finditer(text):
                found = match.group(0)[len(match.group(1)) :]
                names.update(part for part in re.split(r"[\s,]+", found) if len(part) > 2 and part[0] != "[")
        text, n = pattern.subn(replacement, text)
        counts[kind] += n
    for name in sorted(names, key=len, reverse=True):
        text, n = re.subn(rf"(?<!\w){re.escape(name.rstrip('.'))}(?!\w)", "[NAME]", text)
        counts["NAME"] += n
    text = re.sub(r"\[NAME\](?:[ \t]+\[NAME\])+", "[NAME]", text)
    return Redacted(text, {k: v for k, v in counts.items() if v})
