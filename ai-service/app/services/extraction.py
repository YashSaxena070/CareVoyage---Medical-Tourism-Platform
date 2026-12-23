"""Sorts a document and copies its facts with fixed rules. Values are quoted, never judged."""

import re
from datetime import date, datetime

from app.schemas import ExtractedField, ExtractReply
from app.services.ocr import Reading
from app.services.words import contains, normalize

TYPES: dict[str, tuple[str, ...]] = {
    "DISCHARGE_SUMMARY": (
        "discharge summary",
        "discharge letter",
        "date of discharge",
        "discharged",
        "entlassungsbericht",
        "entlassungsbrief",
        "entlassbrief",
        "lettre de sortie",
        "compte rendu d hospitalisation",
        "تقرير الخروج",
        "ملخص الخروج",
    ),
    "TREATMENT_RECORD": (
        "operation report",
        "operative report",
        "operative note",
        "surgery report",
        "operationsbericht",
        "op bericht",
        "compte rendu operatoire",
        "تقرير العملية",
    ),
    "LAB_REPORT": (
        "blood test",
        "laboratory",
        "lab report",
        "haemoglobin",
        "hemoglobin",
        "creatinine",
        "hba1c",
        "cholesterol",
        "reference range",
        "platelets",
        "leucocytes",
        "blutbild",
        "laborbefund",
        "laborwerte",
        "kreatinin",
        "hamoglobin",
        "analyse de sang",
        "bilan sanguin",
        "hemoglobine",
        "تحليل الدم",
        "مختبر",
        "هيموغلوبين",
    ),
    "IMAGING_REPORT": (
        "mri",
        "ct scan",
        "x ray",
        "xray",
        "ultrasound",
        "radiology",
        "angiogram",
        "echocardiogram",
        "mammogram",
        "tomography",
        "irm",
        "scanner",
        "radiographie",
        "echographie",
        "mrt",
        "rontgen",
        "ultraschall",
        "computertomographie",
        "رنين مغناطيسي",
        "الأشعة",
        "صورة أشعة",
    ),
    "PRESCRIPTION": (
        "prescription",
        "medication list",
        "tablet",
        "tablets",
        "capsule",
        "capsules",
        "once a day",
        "twice a day",
        "once daily",
        "twice daily",
        "ordonnance",
        "comprime",
        "comprimes",
        "rezept",
        "tablette",
        "tabletten",
        "taglich",
        "وصفة طبية",
        "أقراص",
    ),
    "MEDICAL_REPORT": (
        "medical report",
        "clinic letter",
        "specialist letter",
        "cardiology letter",
        "orthopaedic letter",
        "doctor letter",
        "physician letter",
        "dear colleague",
        "diagnosis",
        "medical history",
        "arztbrief",
        "befundbericht",
        "diagnose",
        "rapport medical",
        "compte rendu",
        "diagnostic",
        "تقرير طبي",
        "التشخيص",
    ),
}
LABELS = {
    "DISCHARGE_SUMMARY": "discharge summary", "TREATMENT_RECORD": "treatment record", "LAB_REPORT": "lab report", "IMAGING_REPORT": "imaging report",
    "PRESCRIPTION": "prescription", "MEDICAL_REPORT": "medical report", "OTHER": "document of unknown type",
}  # fmt: skip

_MONTHS = {
    m: i
    for i, names in enumerate(
        ("jan january januar janvier", "feb february februar fevrier", "mar march marz mars", "apr april avril", "may mai", "jun june juni juin", "jul july juli juillet",
         "aug august aout", "sep sept september septembre", "oct october okt oktober octobre", "nov november novembre", "dec december dez dezember decembre"), 1)
    for m in names.split()
}  # fmt: skip
_DATE = r"\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{1,2}\.? [^\W\d_]{3,10}\.? \d{4}|[^\W\d_]{3,10}\.? \d{1,2},? \d{4}"
_DATE_LABEL = re.compile(
    rf"(?:report date|date of report|reported on|date|datum|befunddatum|date du compte rendu|تاريخ التقرير|التاريخ)\s*[:.]?\s*({_DATE})",
    re.I,
)
_ANY_DATE = re.compile(_DATE)
_PATIENT = re.compile(
    r"(?:^|\n)\s*(?:patient(?:in|e)?(?:'s)?(?: name| nom)?|name|nom|اسم المريض)\s*[:=]?[ \t]+([^\W\d_][^\n,;|:\d]{2,60})", re.I
)
_ISSUER = re.compile(
    r"(?:^|\n)\s*(?:issued by|hospital|clinic|laboratory|krankenhaus|klinik|labor|h[ôo]pital|clinique|laboratoire|المستشفى)\s*[:=]?[ \t]+([^\n]{3,90})",
    re.I,
)
_ISSUER_LINE = re.compile(
    r"\b(?:hospital|clinic|medical cent(?:re|er)|institute|laborator(?:y|ies)|krankenhaus|klinikum|klinik|h[ôo]pital|clinique)\b|مستشفى|عيادة",
    re.I,
)
_DOCTOR = re.compile(r"\b((?:Dr|Prof)\.?(?: med\.?| Dr\.?)?[ \t]+[^\W\d_][\w'’-]+(?:[ \t]+[A-ZÀ-Þ][\w'’.-]+){0,3})")
_UNIT = r"g/dL|g/L|mg/dL|mmol/L|mmol/mol|µmol/L|umol/L|mg/L|ng/mL|pg/mL|mIU/L|IU/L|U/L|10\^?9/L|10\^?12/L|x10\^?9/L|/µL|/uL|fL|pg|mm/h|mmHg|bpm|sec|kg/m2|kg/m²|%"
_RESULT = re.compile(rf"^\W*([^\W\d_][^\n:;=]{{1,48}}?)\s*[:=]?\s+([<>]?\s?\d+(?:[.,]\d+)?\s?(?:{_UNIT}))(?![\w])", re.M)
_INR = re.compile(r"^\W*(INR|pH)\s*[:=]?\s+(\d+(?:[.,]\d+)?)\s*$", re.M)
_MEDICINE = re.compile(r"^\W*([^\W\d_][\w -]{2,40}?)\s+(\d+(?:[.,]\d+)?\s?(?:mg|mcg|µg|g|ml|IU|units)\b[^\n]{0,70})$", re.M | re.I)


def by_rules(page: Reading) -> ExtractReply:
    if len(page.text) < 25:
        warnings = page.warnings or ["No text could be read."]
        return ExtractReply(
            detected_type="OTHER",
            confidence=0,
            summary=["The content could not be read automatically."],
            warnings=warnings,
            pages=page.pages or None,
        )
    kind, confidence = _kind(page.text)
    if page.source == "OCR":
        confidence = round(confidence * 0.85, 2)
    fields: list[ExtractedField] = []

    def add(code: str, label: str, value: str | None) -> None:
        if value and value.strip():
            fields.append(ExtractedField(code=code, label=label, value=" ".join(value.split())[:300]))

    when = _report_date(page.text)
    issuer = _issuer(page.text)
    patient = _PATIENT.search(page.text)
    doctor = _DOCTOR.search(page.text)
    add("REPORT_DATE", "Report date", when)
    add("ISSUER", "Issued by", issuer)
    add("PATIENT_NAME", "Name on the document", patient.group(1) if patient else None)
    add("DOCTOR", "Doctor named", doctor.group(1) if doctor else None)
    medicines = _MEDICINE.findall(page.text) if kind in {"PRESCRIPTION", "DISCHARGE_SUMMARY", "MEDICAL_REPORT"} else []
    results = [] if kind == "PRESCRIPTION" else _RESULT.findall(page.text) + _INR.findall(page.text)
    for name, value in medicines[:20]:
        add("MEDICINE", name.strip().capitalize(), value)
    for name, value in results[:30]:
        add("RESULT", name.strip(), value)

    article = "An" if LABELS[kind][0] in "aeiou" else "A"
    origin = f"{article} {LABELS[kind]}" + (f" dated {when}" if when else "") + (f", issued by {issuer}" if issuer else "") + "."
    size = f"{page.pages} page{'s' if page.pages != 1 else ''}, " + (
        "read from the text of the file." if page.source == "TEXT" else "recognised from a scan or photo."
    )
    content = ", ".join(
        f"{n} {word}{'s' if n != 1 else ''}" for n, word in ((len(results[:30]), "measured value"), (len(medicines[:20]), "medicine")) if n
    )
    summary = [origin, size] + ([f"It lists {content}. They are copied as written."] if content else [])
    warnings = list(page.warnings)
    if page.source == "OCR":
        warnings.append("Text recognition can misread letters and numbers. Compare the values with the original.")
    if not when:
        warnings.append("No report date was found.")
    if confidence < 0.5:
        warnings.append("The type of the document is not certain.")
    return ExtractReply(detected_type=kind, confidence=confidence, fields=fields, summary=summary, warnings=warnings, pages=page.pages)


def _kind(text: str) -> tuple[str, float]:
    whole, top = normalize(text), normalize(text[:250])
    scores = {kind: sum(1 + 2 * contains(top, w) for w in words if contains(whole, w)) for kind, words in TYPES.items()}
    ranked = sorted(scores.items(), key=lambda s: -s[1])
    (kind, best), (_, second) = ranked[0], ranked[1]
    if best == 0:
        return "OTHER", 0.2
    return kind, round(min(0.95, 0.4 + 0.1 * best + 0.25 * (best - second) / best), 2)


def _report_date(text: str) -> str | None:
    labelled = _DATE_LABEL.search(text)
    candidates = [labelled.group(1)] if labelled else _ANY_DATE.findall(text)[:5]
    for raw in candidates:
        found = _parse(raw)
        if found:
            return found
    return None


def _parse(raw: str) -> str | None:
    """ISO date when the order is clear. 03/04/2026 can be March or April, so it stays as written."""
    if match := re.fullmatch(r"(\d{4})-(\d{1,2})-(\d{1,2})", raw):
        return _iso(*map(int, match.groups()))
    if match := re.fullmatch(r"(\d{1,2})([./-])(\d{1,2})[./-](\d{2,4})", raw):
        first, sign, second, year = int(match[1]), match[2], int(match[3]), int(match[4])
        year += 2000 if year < 100 else 0
        if sign == "." or first > 12:
            return _iso(year, second, first)
        if second > 12:
            return _iso(year, first, second)
        return raw if first != second else _iso(year, first, second)
    words = normalize(raw).split()
    if len(words) == 3:
        month = next((_MONTHS[w] for w in words if w in _MONTHS), None)
        numbers = [int(w) for w in words if w.isdigit()]
        if month and len(numbers) == 2:
            return _iso(max(numbers), month, min(numbers))
    return None


def _iso(year: int, month: int, day: int) -> str | None:
    try:
        found = datetime(year, month, day).date()
    except ValueError:
        return None
    return found.isoformat() if date(1950, 1, 1) <= found <= date.today() else None


def _issuer(text: str) -> str | None:
    if labelled := _ISSUER.search(text):
        return labelled.group(1).strip(" .,:")
    return next((line.strip(" .,:") for line in text.splitlines()[:12] if 5 < len(line.strip()) < 90 and _ISSUER_LINE.search(line)), None)
