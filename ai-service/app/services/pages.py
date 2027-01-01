"""Basic questions about the platform as a whole. Each has a page of the website and an answer in every language."""

from dataclasses import dataclass

from app.schemas import Knowledge
from app.services import texts
from app.services.knowledge import COST_WORDS, HELP_WORDS, JOURNEY_WORDS, content_words, forms
from app.services.words import normalize, stem

HOW = "/how-it-works"
COMPARE = "/compare"
CONSULTATION = "/consultation"
CONTACT = "/contact"
FAQ = "/faq"


@dataclass(frozen=True)
class Page:
    link: str
    label: dict[str, str]
    answer: dict[str, str]
    asks: frozenset[str]
    """One of these words has to be in the question."""
    beside: frozenset[str] = frozenset()
    """These may stand next to it. Any other word gives the question a topic of its own."""


def _words(text: str) -> frozenset[str]:
    """The words with their singular, so that "price" also finds "prices"."""
    return frozenset(form for word in normalize(text).split() for form in (word, stem(word)))


_TREATMENT = _words(
    """treatment surgery operation procedure therapy care specialty
    traitement opération chirurgie intervention soins spécialité
    behandlung behandlungen operation operationen eingriff eingriffe fachgebiet fachgebiete therapie
    علاج علاجات عملية عمليات جراحة جراحات تخصصات"""
)
_HOSPITAL = _words(
    "hospital clinic hôpital hôpitaux clinique krankenhaus krankenhäuser krankenhäusern klinik kliniken مستشفى مستشفيات عيادة عيادات"
)
_DOCTOR = _words(
    """doctor surgeon specialist physician médecin docteur chirurgien spécialiste
    arzt ärzte ärzten ärztin ärztinnen chirurg chirurgen spezialist spezialisten facharzt fachärzte طبيب أطباء دكتور جراح جراحون"""
)
# Next to one of the three lists above these only ask to see the list
_CHOICE = _words(
    """offer available list show see find choose select partner work india all different kind type best
    proposez offrez disponible liste montrer voir trouver choisir partenaire travaillez collaborez inde tout tous toutes type meilleur meilleurs
    bieten anbieten angeboten verfügbar liste zeigen sehen finden wählen auswählen partner arbeiten zusammen indien alle arten beste besten
    تقدمون تقدمونها متوفرة متاحة متوفرون قائمة شركاء شريكة هند جميع أفضل تتعاملون تعملون أنواع معهم معها"""
)

PAGES = (
    Page(
        link=HOW,
        label=texts.LINK_HOW,
        answer=texts.HOW_IT_WORKS,
        asks=JOURNEY_WORDS
        | _words("CareVoyage website site Webseite Website موقع موقعكم happen next passe suite nächste nächster nächstes التالي التالية"),
        beside=_TREATMENT
        | _words(
            """first journey trip travel tourism medical india everything
            premier première voyage séjour tourisme médical inde tout
            erste erster erstes zuerst reise behandlungsreise medizintourismus indien alles
            أول أولى رحلة سفر هند كيرفوياج"""
        ),
    ),
    Page(
        link=COMPARE,
        label=texts.LINK_COMPARE,
        answer=texts.COST,
        asks=_words(" ".join(COST_WORDS)),
        beside=_TREATMENT
        | _words(
            """india total usually medical than compare comparison home country uk usa us england germany france canada australia
            inde total comparer comparaison chez pays france belgique suisse
            indien insgesamt vergleichen vergleich als hier zuhause deutschland österreich schweiz
            هند أقارن مقارنة بلدي هنا السعودية الإمارات"""
        ),
    ),
    Page(link="/treatments", label=texts.LINK_TREATMENTS, answer=texts.TREATMENTS, asks=_TREATMENT, beside=_CHOICE | _HOSPITAL),
    Page(link="/hospitals", label=texts.LINK_HOSPITALS, answer=texts.HOSPITALS, asks=_HOSPITAL, beside=_CHOICE),
    Page(link="/doctors", label=texts.LINK_DOCTORS, answer=texts.DOCTORS, asks=_DOCTOR, beside=_CHOICE | _HOSPITAL),
    Page(
        link=CONSULTATION,
        label=texts.LINK_CONSULTATION,
        answer=texts.CONSULTATION,
        asks=_words(
            """book booking appointment consultation inquiry enquiry
            réserver réservation rendez consultation
            buchen buchung termin beratung beratungstermin sprechstunde
            أحجز حجز موعد موعدا استشارة"""
        ),
        beside=_TREATMENT
        | _HOSPITAL
        | _DOCTOR
        | _words("make request schedule arrange video online demander obtenir vidéo vereinbaren anfragen bekommen video أطلب طلب فيديو"),
    ),
    Page(
        link=CONTACT,
        label=texts.LINK_CONTACT,
        answer=texts.CONTACT,
        asks=_words(
            """contact reach phone telephone email mail address office located someone somebody human
            contact contacter joindre téléphone mail adresse bureau situés quelqu
            kontakt kontaktieren erreichen telefon telefonnummer email mail adresse büro jemand jemandem mitarbeiter
            أتصل اتصال أتواصل تواصل هاتف بريد عنوان عنوانكم مكتب مكتبكم شخص"""
        ),
        beside=_words(
            """number call write speak talk team agency real
            numéro appeler écrire parler équipe agence vrai
            nummer anrufen schreiben sprechen reden team agentur echten
            رقم بكم معكم إلكتروني أتحدث فريق"""
        ),
    ),
    Page(
        link="/register",
        label=texts.LINK_ACCOUNT,
        answer=texts.ACCOUNT,
        asks=_words(
            "account register registration signup compte inscrire inscription konto registrieren registrierung حساب حسابا أسجل تسجيل"
        ),
        beside=_words("create open new make créer ouvrir nouveau erstellen eröffnen anlegen neues أنشئ إنشاء أفتح فتح جديد جديدا"),
    ),
    Page(
        link="/login",
        label=texts.LINK_SIGN_IN,
        answer=texts.SIGN_IN,
        asks=_words(
            """login log sign signin password connexion connecter mot passe
            einloggen anmelden anmeldung melde passwort دخول كلمة مرور"""
        ),
        beside=_words(
            """account forgot forgotten lost reset change new compte oublié perdu changer nouveau
            konto vergessen verloren ändern neues حساب حسابي نسيت أسجل تسجيل تغيير"""
        ),
    ),
    Page(
        link=FAQ,
        label=texts.LINK_FAQ,
        answer=texts.DOCUMENTS,
        asks=_words("document paper paperwork report documents papiers dokumente unterlagen papiere befunde وثائق مستندات أوراق تقارير"),
        beside=_words(
            """medical required necessary prepare send upload bring provide
            médicaux nécessaires requis préparer envoyer fournir apporter
            medizinische nötig erforderlich benötigt vorbereiten schicken senden hochladen mitbringen
            طبية مطلوبة لازمة أجهز أرسل أرفع"""
        ),
    ),
)
LABELS = {page.link: page.label for page in PAGES}
# A model gets the same answers. The FAQ entries reach it from the platform
KNOWLEDGE = [Knowledge(title=page.label["en"], text=page.answer["en"], link=page.link) for page in PAGES if page.link != FAQ]


def about(question: str) -> Page | None:
    """The page that the whole question is about: "Which hospitals do you work with?", but not "Are the hospitals near the sea?"."""
    words = [set(forms(w)) for w in content_words(question)]
    for page in PAGES:
        known = page.asks | page.beside | HELP_WORDS
        if any(w & page.asks for w in words) and all(w & known for w in words):
            return page
    return None
