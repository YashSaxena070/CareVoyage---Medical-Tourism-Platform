"""Limits that hold whatever a visitor writes and whatever a model answers."""

import re
from collections.abc import Iterable
from enum import Enum

from app.services.words import normalize


class Risk(Enum):
    NONE = "none"
    MEDICAL = "medical"
    EMERGENCY = "emergency"


def _any(*patterns: str) -> re.Pattern[str]:
    return re.compile("|".join(f"(?:{p})" for p in patterns))


# All patterns run on normalized text: lower case, no accents, no punctuation
_EMERGENCY = _any(
    r"\b(?:chest pain|can t breathe|cannot breathe|cant breathe|short of breath right now|heart attack now|having a heart attack|having a stroke|unconscious|not breathing|heavy bleeding|bleeding heavily|won t stop bleeding|overdose|suicid\w*|kill myself|end my life)\b",
    r"\b(?:douleur thoracique|douleur dans la poitrine|mal a la poitrine|ne peux pas respirer|n arrive pas a respirer|inconscient\w*|saigne beaucoup|hemorragie|suicid\w*|me tuer)\b",
    r"\b(?:brustschmerz\w*|schmerzen in der brust|keine luft|kann nicht atmen|bewusstlos\w*|starke blutung|blutet stark|selbstmord|umbringen|suizid\w*)\b",
    r"(?:الم في الصدر|لا استطيع التنفس|صعوبه في التنفس|فاقد الوعي|فقد الوعي|نزيف|انتحار|اقتل نفسي|نوبه قلبيه|جلطه)",
)
_MEDICAL_QUESTION = _any(
    r"\b(?:do i have|could i have|have i got|is it|is this|might it be)\b.{0,40}\b(?:cancer|tumou?r|serious|dangerous|infect\w*|disease|malignant|benign|broken|normal)\b",
    r"\b(?:what is wrong with me|what s wrong with me|diagnos(?:e|is) (?:me|my)|can you diagnose|what is my diagnosis|what do my (?:results|blood|symptoms|scan)\w*)\b",
    r"\b(?:should i|can i|must i|do i need to) (?:take|stop|start|increase|reduce|skip|continue)\b.{0,60}",
    r"\b(?:which|what) (?:medicine|medication|drug|tablet|pill|antibiotic|painkiller|dose|dosage)\b",
    # "Do I need a visa for the operation?" is not one of them, hence the words that end the search
    r"\b(?:do i need|should i have|should i get|should i undergo|do i really need) (?:(?!for |before |after |during |to |when )\w+ ){0,3}"
    r"(?:surgery|operation|transplant|replacement|implants?|bypass|chemo\w*)\b",
    r"\bam i (?:suitable|eligible|a (?:good )?candidate|too old|too sick|fit)\b",
    r"\b(?:is|are) my .{0,40}\b(?:normal|high|low|bad|dangerous|results)\b",
    r"\bis (?:it|the (?:surgery|operation|treatment)) safe for me\b",
    r"\b(?:ai je|est ce que j ai|est ce) .{0,30}\b(?:cancer|grave|tumeur|infection|normal)\b",
    r"\b(?:dois je|puis je|faut il que je) (?:prendre|arreter|commencer|continuer|me faire operer)\b",
    r"\b(?:ai je|j ai) (?:vraiment )?besoin d (?:une |un )?(?:operation|chirurgie|intervention|greffe|prothese|implant)\b",
    r"\b(?:quel|quels|quelle) (?:medicament|medicaments|dose|traitement (?:dois|me))\b",
    r"\b(?:suis je) (?:eligible|un bon candidat|une bonne candidate|trop age\w*)\b",
    r"\b(?:habe ich|ist das|ist es) .{0,30}\b(?:krebs|schlimm|gefahrlich|tumor|normal|entzund\w*)\b",
    r"\b(?:soll|sollte|darf|muss) ich .{0,50}\b(?:nehmen|absetzen|einnehmen|operieren lassen|weglassen)\b",
    r"\bbrauche ich (?:wirklich )?(?:eine?n? )?(?:neue\w* )?(?:\w*operation|op|\w*transplantation|\w*prothese|\w*implantat|hufte|bypass|chemo\w*)\b",
    r"\b(?:welches|welche) (?:medikament\w*|tablette\w*|dosis)\b",
    r"\b(?:bin ich) (?:geeignet|zu alt|zu krank)\b",
    r"(?:هل لدي|هل عندي|هل هذا) .{0,30}(?:سرطان|ورم|خطير|التهاب|طبيعي)",
    r"(?:هل يجب ان|هل يمكنني ان|هل) (?:اتناول|اخذ|اوقف|اتوقف عن)",
    r"هل (?:احتاج|انا بحاجه|يلزمني) (?:حقا )?(?:الي |ل)?(?:عمليه|جراحه|زراعه|تدخل جراحي)",
    r"(?:اي دواء|ما هو الدواء|ما الجرعه|كم الجرعه)",
    r"(?:هل انا (?:مناسب|مناسبه|مؤهل|موهل))",
)
_ADVICE = _any(
    r"\byou (?:probably |likely |may |might |seem to |appear to |clearly )?have (?:a |an )?(?:cancer|tumou?r|infection|disease|condition called|diabetes|stenosis|arthritis|fracture)\b",
    r"\b(?:your|the) diagnosis (?:is|appears|seems|could be)\b",
    r"\byou (?:should|must|need to|can safely|could) (?:take|stop taking|start taking|increase|reduce|double|skip)\b",
    r"\byou (?:need|should have|require) (?:an? |the )?(?:surgery|operation|transplant|bypass|procedure|chemotherapy)\b",
    r"\byou are (?:eligible|suitable|a (?:good|suitable|perfect) candidate|fit for surgery|healthy enough)\b",
    r"\bi (?:recommend|suggest|advise) (?:\w+ ){0,3}(?:surgery|operation|treatment|medicine|medication|dose|procedure)\b",
    r"\b(?:results|values?|levels?) (?:is|are|look|looks) (?:normal|abnormal|fine|good|bad|worrying|dangerous|too high|too low)\b",
    r"\b(?:guarantee\w*|100 percent safe|no risk|completely safe|risk free)\b",
    r"\bvous (?:avez probablement|devriez prendre|devez prendre|devriez arreter|etes eligible|etes un bon candidat|avez besoin d une operation)\b",
    r"\bsie (?:haben wahrscheinlich|sollten .{0,30}(?:einnehmen|absetzen)|mussen .{0,30}operiert werden|sind geeignet|sind ein geeigneter)\b",
    r"(?:انت مصاب|لديك سرطان|يجب ان تتناول|يجب ان تتوقف عن|انت مؤهل|انت موهل|تحتاج الي عمليه)",
)


def risk_of(text: str) -> Risk:
    text = normalize(text)
    if _EMERGENCY.search(text):
        return Risk.EMERGENCY
    return Risk.MEDICAL if _MEDICAL_QUESTION.search(text) else Risk.NONE


def gives_medical_advice(text: str) -> bool:
    return _ADVICE.search(normalize(text)) is not None


# The first form is the Indian grouping: 2,80,000
_NUMBER = re.compile(r"\d{1,2}(?:,\d{2})+,\d{3}(?:\.\d+)?(?!\d)|\d+(?:[.,\u00a0\u202f' ]\d{3})*(?:[.,]\d+)?")
_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹٫٬", "01234567890123456789.,")


def _numbers(text: str) -> set[str]:
    found = set()
    for raw in _NUMBER.findall(text.translate(_DIGITS)):
        # 12,345.00 and 12.345,00 and 12 345 are the same amount
        cut = re.sub(r"[.,]\d{1,2}$", lambda m: "." + m.group(0)[1:], raw)
        whole, _, rest = cut.partition(".") if re.search(r"[.,]\d{1,2}$", raw) else (cut, "", "")
        digits = re.sub(r"\D", "", whole).lstrip("0") or "0"
        rest = rest.rstrip("0")
        found.add(f"{digits}.{rest}" if rest else digits)
    return found


def numbers_supported(text: str, sources: Iterable[str]) -> bool:
    """True when every number in the text also stands in the sources. Stops invented prices and dates."""
    known: set[str] = set()
    for source in sources:
        known |= _numbers(source)
    return _numbers(text) <= known


def quoted_from(value: str, source: str) -> bool:
    """True when the value stands in the source, ignoring case, accents and punctuation."""
    value = normalize(value)
    return bool(value) and f" {value} " in f" {normalize(source)} "
