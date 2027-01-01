"""Makes text comparable across spelling, accents and Arabic letter forms."""

import re
import unicodedata

_ARABIC = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ى": "ي", "ة": "ه", "ؤ": "و", "ئ": "ي", "ـ": None})
_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")


def normalize(text: str) -> str:
    """Lower case without accents, vowel marks and punctuation."""
    text = unicodedata.normalize("NFKC", text).translate(_ARABIC).translate(_DIGITS).lower().replace("ß", "ss")
    text = "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.combining(c))
    return re.sub(r"[\W_]+", " ", text).strip()


# Function words only. Whatever is left in a question should say what it is about.
STOPWORDS = frozenset(
    normalize(
        """a an any and are as at be can could do does for from get have how i if in is it me my need of on or should that the there they this to
        was we what when where which who why will with would you your about am but not no yes please tell long want go must hello hi
        into up take takes explain thank thanks own
        le la les l un une des de du d et ou est ce cet cette ces que qui quoi pour dans avec sans mon ma mes ton ta tes son sa ses notre nos
        votre vos leur leurs qu je j il elle on nous vous ils elles me m te t se s lui y en sur sous au aux a ai as avons avez ont suis sommes etes
        sont etre avoir fait faire puis peut peux pouvez peuvent faut besoin comment quand pourquoi quel quelle quels quelles ne n pas si oui non
        merci bonjour bonsoir par voudrais veux dois doit devez ça cela prend prendre
        der die das dem den des ein eine einer eines einem einen und oder ist sind war bin ich du er sie es wir ihr mein meine meinen meiner meinem
        ihre ihren ihrem ihnen mir mich uns unser mit ohne für von zu zum zur im in am an auf aus bei nach wie was wer wo wann warum welche welchem welchen welcher
        welches kann können darf muss müssen soll brauche brauchen braucht habe hat haben hoch viel nicht auch nur noch wenn dann ob bitte danke
        hallo gibt möchte man
        في من على إلى عن مع هل ما ماذا كيف متى أين لماذا هذا هذه ذلك تلك لي لك له لها أنا أنت هو هي نحن هم كم كان يكون يمكن يمكنني يمكنه أحتاج
        يجب أن أو قد لا نعم شكرا مرحبا أهلا السلام عليكم أريد عند كل أي"""
    ).split()
)


def stem(token: str) -> str:
    """Rough and predictable. Good enough to match singular and plural."""
    if re.search(r"[\u0600-\u06ff]", token):
        return token[2:] if token.startswith("ال") and len(token) > 4 else token
    for ending, keep, least in (("ies", "y", 3), ("ing", "", 3), ("ed", "", 3), ("es", "", 4), ("s", "", 3), ("e", "", 4)):
        if token.endswith(ending) and len(token) - len(ending) >= least:
            return token[: -len(ending)] + keep
    return token


def tokens(text: str) -> list[str]:
    return [stem(t) for t in normalize(text).split() if t not in STOPWORDS and len(t) > 1]


def contains(text: str, phrase: str) -> bool:
    """Whole words in normalized text. Arabic words may carry the article or a short prefix."""
    phrase = normalize(phrase)
    if re.search(r"[\u0600-\u06ff]", phrase):
        # ألم, "pain", only looks as if it had an article
        bare = phrase[2:] if phrase.startswith("ال") and len(phrase) > 4 else phrase
        return re.search(rf"(?:^| )(?:و|ل|ب|ك|ف)?(?:ال|لل)?{re.escape(bare)}(?: |$)", text) is not None
    return f" {phrase} " in f" {text} "
