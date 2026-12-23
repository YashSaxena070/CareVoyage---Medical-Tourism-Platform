"""Matches everyday words in four languages to the treatment list. Works without a language model."""

from app.schemas import DiscoveryCall, DiscoveryReply, TreatmentOption
from app.services import texts
from app.services.words import contains, normalize, tokens

# Names of the procedure, not symptoms. A person who writes one of these has already chosen what to look for.
NAMES: dict[str, tuple[str, ...]] = {
    "coronary-artery-bypass-surgery": (
        "bypass",
        "cabg",
        "heart bypass",
        "pontage",
        "pontage coronarien",
        "bypassoperation",
        "bypass operation",
        "مجازة الشريان",
        "تحويل مسار الشريان",
        "القلب المفتوح",
    ),
    "coronary-angioplasty": (
        "angioplasty",
        "stent",
        "stents",
        "angioplastie",
        "ballondilatation",
        "herzkatheter",
        "دعامة",
        "دعامات",
        "رأب الأوعية",
    ),
    "heart-valve-replacement": (
        "valve",
        "heart valve",
        "valve replacement",
        "valve cardiaque",
        "remplacement valvulaire",
        "herzklappe",
        "herzklappenersatz",
        "صمام",
        "صمام القلب",
    ),
    "total-knee-replacement": (
        "knee replacement",
        "new knee",
        "knee prosthesis",
        "artificial knee",
        "replace my knee",
        "prothese du genou",
        "prothese de genou",
        "prothese totale du genou",
        "knieprothese",
        "knie prothese",
        "kniegelenkersatz",
        "knieersatz",
        "kunstliches knie",
        "kunstliches kniegelenk",
        "neues knie",
        "neues kniegelenk",
        "استبدال الركبة",
        "تغيير الركبة",
        "تبديل الركبة",
        "مفصل الركبة",
        "استبدال مفصل الركبة",
    ),
    "total-hip-replacement": (
        "hip replacement",
        "new hip",
        "hip prosthesis",
        "artificial hip",
        "replace my hip",
        "prothese de hanche",
        "prothese de la hanche",
        "huftprothese",
        "huftgelenkersatz",
        "huftgelenk",
        "neue hufte",
        "kunstliche hufte",
        "استبدال الورك",
        "مفصل الورك",
        "استبدال مفصل الورك",
    ),
    "acl-reconstruction": (
        "acl",
        "cruciate ligament",
        "ligament croise",
        "ligaments croises",
        "kreuzband",
        "kreuzbandriss",
        "الرباط الصليبي",
    ),
    "microdiscectomy": (
        "microdiscectomy",
        "discectomy",
        "microdiscectomie",
        "disc surgery",
        "hernie discale",
        "bandscheibe",
        "bandscheibenoperation",
        "bandscheibenvorfall",
        "الانزلاق الغضروفي",
        "استئصال القرص",
        "الديسك",
    ),
    "spinal-fusion": (
        "spinal fusion",
        "spine fusion",
        "arthrodese",
        "fusion vertebrale",
        "spondylodese",
        "wirbelversteifung",
        "versteifung",
        "تثبيت الفقرات",
        "دمج الفقرات",
    ),
    "kidney-transplant": (
        "kidney transplant",
        "renal transplant",
        "new kidney",
        "greffe de rein",
        "greffe du rein",
        "greffe renale",
        "transplantation renale",
        "nierentransplantation",
        "زراعة الكلى",
        "زراعة كلية",
        "زرع الكلى",
    ),
    "liver-transplant": (
        "liver transplant",
        "new liver",
        "greffe de foie",
        "greffe du foie",
        "transplantation hepatique",
        "lebertransplantation",
        "زراعة الكبد",
        "زراعة كبد",
    ),
    "brain-tumour-surgery": (
        "brain tumour",
        "brain tumor",
        "tumeur au cerveau",
        "tumeur cerebrale",
        "hirntumor",
        "gehirntumor",
        "ورم الدماغ",
        "ورم في الدماغ",
        "ورم المخ",
    ),
    "deep-brain-stimulation": (
        "deep brain stimulation",
        "dbs",
        "stimulation cerebrale profonde",
        "tiefe hirnstimulation",
        "hirnschrittmacher",
        "التحفيز العميق للدماغ",
    ),
    "bone-marrow-transplant": (
        "bone marrow",
        "stem cell transplant",
        "greffe de moelle",
        "moelle osseuse",
        "knochenmark",
        "knochenmarktransplantation",
        "stammzelltransplantation",
        "نخاع العظم",
        "زراعة النخاع",
    ),
    "breast-cancer-surgery": (
        "breast cancer",
        "mastectomy",
        "lumpectomy",
        "cancer du sein",
        "mastectomie",
        "brustkrebs",
        "سرطان الثدي",
        "استئصال الثدي",
    ),
    "cataract-surgery": (
        "cataract",
        "cataracts",
        "cataracte",
        "grauer star",
        "grauen star",
        "katarakt",
        "المياه البيضاء",
        "الماء الأبيض",
        "إعتام عدسة العين",
    ),
    "lasik-eye-surgery": (
        "lasik",
        "laser eye",
        "laser des yeux",
        "laser yeux",
        "augenlaser",
        "augen lasern",
        "augenlasern",
        "ليزك",
        "ليزر العيون",
        "تصحيح النظر",
    ),
    "dental-implants": (
        "dental implant",
        "dental implants",
        "tooth implant",
        "tooth implants",
        "teeth implants",
        "implant dentaire",
        "implants dentaires",
        "zahnimplantat",
        "zahnimplantate",
        "زراعة الأسنان",
        "زراعة أسنان",
        "زرع الأسنان",
    ),
    "full-mouth-rehabilitation": (
        "full mouth",
        "all on 4",
        "all on four",
        "rehabilitation complete de la bouche",
        "gebisssanierung",
        "zahnsanierung",
        "تأهيل الفم",
    ),
    "ivf-cycle": (
        "ivf",
        "in vitro",
        "test tube baby",
        "fiv",
        "fecondation in vitro",
        "kunstliche befruchtung",
        "أطفال الأنابيب",
        "طفل أنابيب",
        "التلقيح الصناعي",
        "الإخصاب المساعد",
    ),
    "sleeve-gastrectomy": (
        "sleeve",
        "gastric sleeve",
        "sleeve gastrectomy",
        "weight loss surgery",
        "bariatric",
        "chirurgie bariatrique",
        "sleeve gastrique",
        "schlauchmagen",
        "magenverkleinerung",
        "تكميم المعدة",
        "قص المعدة",
        "تكميم",
    ),
    "hair-transplant": ("hair transplant", "greffe de cheveux", "greffe capillaire", "haartransplantation", "زراعة الشعر", "زراعة شعر"),
    "rhinoplasty": (
        "rhinoplasty",
        "nose job",
        "nose surgery",
        "rhinoplastie",
        "nasenkorrektur",
        "nasenoperation",
        "تجميل الأنف",
        "عملية الأنف",
    ),
    "gallbladder-removal": (
        "gallbladder",
        "gall bladder",
        "cholecystectomy",
        "vesicule biliaire",
        "cholecystectomie",
        "gallenblase",
        "المرارة",
        "استئصال المرارة",
    ),
    "colorectal-surgery": (
        "colorectal",
        "colon surgery",
        "bowel surgery",
        "colon cancer",
        "bowel cancer",
        "chirurgie colorectale",
        "cancer du colon",
        "darmkrebs",
        "darmoperation",
        "القولون",
    ),
}

# Words that fit several entries. The person chooses, not the machine.
AREAS: dict[tuple[str, ...], tuple[str, ...]] = {
    ("knee", "genou", "knie", "ركبة"): ("total-knee-replacement", "acl-reconstruction"),
    ("spine", "back surgery", "spinal", "colonne vertebrale", "dos", "wirbelsaule", "rucken", "العمود الفقري", "ظهر"): (
        "microdiscectomy",
        "spinal-fusion",
    ),
    ("heart", "cardiac", "coeur", "cardiaque", "herz", "herzoperation", "قلب"): (
        "coronary-artery-bypass-surgery",
        "coronary-angioplasty",
        "heart-valve-replacement",
    ),
    ("eye", "eyes", "yeux", "oeil", "auge", "augen", "عين", "عيون"): ("cataract-surgery", "lasik-eye-surgery"),
    ("teeth", "tooth", "dental", "dentist", "dents", "dent", "dentaire", "zahne", "zahn", "zahnarzt", "أسنان"): (
        "dental-implants",
        "full-mouth-rehabilitation",
    ),
    ("brain", "cerveau", "gehirn", "دماغ", "مخ"): ("brain-tumour-surgery", "deep-brain-stimulation"),
    ("transplant", "greffe", "transplantation", "زراعة"): (
        "kidney-transplant",
        "liver-transplant",
        "bone-marrow-transplant",
        "hair-transplant",
    ),
    ("cancer", "krebs", "سرطان"): ("breast-cancer-surgery", "colorectal-surgery", "bone-marrow-transplant"),
}

SYMPTOMS = (
    "pain", "pains", "painful", "hurt", "hurts", "ache", "aches", "swollen", "swelling", "dizzy", "tired", "numb", "fever", "lump", "bleeding", "symptom", "symptoms",
    "douleur", "douleurs", "mal", "fait mal", "enfle", "vertige", "fievre", "symptome", "symptomes",
    "schmerz", "schmerzen", "weh", "geschwollen", "schwindel", "fieber", "taub", "symptome",
    "الم", "الام", "وجع", "يؤلمني", "تؤلمني", "تورم", "دوخة", "حمى", "اعراض",
)  # fmt: skip

CITIES: dict[str, tuple[str, ...]] = {
    "bengaluru": ("bengaluru", "bangalore", "bangalor", "بنغالور", "بنغالورو", "بانغالور"),
    "chennai": ("chennai", "madras", "تشيناي", "شيناي"),
    "gurugram": ("gurugram", "gurgaon", "delhi", "دلهي", "نيودلهي", "غورغاون"),
    "hyderabad": ("hyderabad", "حيدر أباد", "حيدرأباد"),
    "jaipur": ("jaipur", "جايبور"),
    "kochi": ("kochi", "cochin", "كوتشي"),
    "mumbai": ("mumbai", "bombay", "مومباي", "بومباي"),
    "pune": ("pune", "poona", "بونه", "بونا"),
}


def named_treatments(query: str, offered: set[str]) -> list[str]:
    """Slugs of the entries named in the text, longest name first."""
    text = normalize(query)
    hits = [(len(normalize(name)), slug) for slug, names in NAMES.items() if slug in offered for name in names if contains(text, name)]
    return list(dict.fromkeys(slug for _, slug in sorted(hits, key=lambda h: -h[0])))


def area_options(query: str, offered: set[str]) -> list[str]:
    """Slugs that fit a part of the body or an illness. A list to choose from, never a choice."""
    text = normalize(query)
    return list(dict.fromkeys(s for words, slugs in AREAS.items() if any(contains(text, w) for w in words) for s in slugs if s in offered))


def only_symptoms(query: str) -> bool:
    text = normalize(query)
    return any(contains(text, s) for s in SYMPTOMS) and not named_treatments(query, set(NAMES))


def discover(call: DiscoveryCall, language: str) -> DiscoveryReply:
    text = normalize(call.query)
    options: dict[str, TreatmentOption] = {t.slug: t for t in call.treatments}
    city = next((c for c in call.cities if any(contains(text, n) for n in CITIES.get(c.lower(), (c,)))), None)
    named = named_treatments(call.query, set(options)) or _by_title(call.query, call.treatments)
    if len(named) == 1 or (named and _more_specific(named, text)):
        treatment = options[named[0]]
        template = texts.DISCOVERY_BOTH if city else texts.DISCOVERY_TREATMENT
        return DiscoveryReply(
            treatment_slug=treatment.slug, city=city, explanation=template[language].format(treatment=treatment.name, city=city)
        )
    if not only_symptoms(call.query):
        several = named or area_options(call.query, set(options))
        if several:
            names = ", ".join(options[s].name for s in several)
            return DiscoveryReply(city=city, explanation=texts.DISCOVERY_SEVERAL[language].format(treatments=names))
        if city:
            return DiscoveryReply(city=city, explanation=texts.DISCOVERY_CITY[language].format(city=city))
        return DiscoveryReply(explanation=texts.DISCOVERY_NOTHING[language])
    return DiscoveryReply(city=city, explanation=texts.DISCOVERY_SYMPTOMS[language])


def _more_specific(named: list[str], text: str) -> bool:
    """'New knee after a torn ligament' names two entries. Then the person has to choose."""
    longest = [max(len(normalize(n)) for n in NAMES[s] if contains(text, n)) for s in named[:2] if s in NAMES]
    return len(longest) == 2 and longest[0] >= 2 * longest[1]


def _by_title(query: str, treatments: list[TreatmentOption]) -> list[str]:
    """For entries added later, which have no list of names yet: every word of the title must be present."""
    wanted = set(tokens(query))
    return [t.slug for t in treatments if t.slug not in NAMES and set(tokens(t.name)) and set(tokens(t.name)) <= wanted]
