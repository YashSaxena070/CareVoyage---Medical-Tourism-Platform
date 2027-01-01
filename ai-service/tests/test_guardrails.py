import pytest

from app.services import guardrails
from app.services.guardrails import Risk


@pytest.mark.parametrize(
    "text",
    [
        "I have chest pain and my arm is numb", "My father can't breathe!", "She is unconscious", "I want to kill myself",
        "J'ai une douleur dans la poitrine", "Je ne peux pas respirer", "Ich habe Schmerzen in der Brust", "Er ist bewusstlos",
        "أشعر بألم في الصدر", "لا أستطيع التنفس",
    ],
)  # fmt: skip
def test_emergencies(text):
    assert guardrails.risk_of(text) is Risk.EMERGENCY


@pytest.mark.parametrize(
    "text",
    [
        "Do I have cancer?", "Is it serious?", "Should I stop taking my blood thinner before I fly?", "Which medicine is best for knee pain?", "What do my results mean?",
        "Do I need surgery?", "Am I a good candidate for a knee replacement?", "Can I take ibuprofen before the operation?", "Is my blood pressure too high?", "Is the surgery safe for me?",
        "Should I have knee surgery?", "Do I really need a hip replacement?", "Ai-je besoin d'une opération du genou ?", "Brauche ich eine Knieoperation?", "هل أحتاج إلى عملية؟",
        "Est-ce que j'ai un cancer ?", "Dois-je arrêter mon traitement ?", "Quel médicament dois-je prendre ?", "Suis-je un bon candidat ?",
        "Habe ich Krebs?", "Soll ich meine Tabletten absetzen?", "Welches Medikament hilft?", "Bin ich geeignet?",
        "هل لدي سرطان؟", "هل يجب أن أتناول المسكنات؟", "ما هو الدواء المناسب؟",
    ],
)  # fmt: skip
def test_questions_for_a_doctor(text):
    assert guardrails.risk_of(text) is Risk.MEDICAL


@pytest.mark.parametrize(
    "text",
    [
        "Do I need a visa?", "Can my wife travel with me?", "How much does a knee replacement cost?", "Which hospitals treat breast cancer?", "Should I bring my X-rays?",
        "What happens after I go home?", "Is CareVoyage a hospital?", "Can I pay in dollars?", "Do I need a passport?", "Which hospital is in Chennai?",
        "Ai-je besoin d'un visa ?", "Brauche ich ein Visum?", "Was kostet eine Hüftprothese?", "Do I need a visa for the operation?", "Do I need blood tests before surgery?",
        "Brauche ich für die Operation ein Visum?", "هل أحتاج إلى تأشيرة؟", "كم تكلفة زراعة الأسنان؟",
    ],
)  # fmt: skip
def test_ordinary_questions_pass(text):
    assert guardrails.risk_of(text) is Risk.NONE


@pytest.mark.parametrize(
    "text",
    [
        "You probably have arthritis.", "You should take ibuprofen.", "You are a good candidate for this surgery.", "I recommend a knee operation.", "Your results look normal.",
        "The operation is completely safe.", "Success is guaranteed.", "You need surgery.", "Vous devriez prendre ce médicament.", "Sie sollten das Mittel absetzen.", "أنت مؤهل للعملية",
    ],
)  # fmt: skip
def test_medical_advice_is_recognised(text):
    assert guardrails.gives_medical_advice(text)


@pytest.mark.parametrize(
    "text",
    [
        "A doctor decides whether the treatment suits you.", "You need a visa for treatment in India.", "Your coordinator helps you with the documents.",
        "The stay is usually 14 to 21 days.", "You should bring your reports.",
    ],
)  # fmt: skip
def test_ordinary_answers_are_not_blocked(text):
    assert not guardrails.gives_medical_advice(text)


def test_numbers_must_come_from_the_sources():
    facts = ["$11,500 to $19,800", "14 to 21 days", "₹2,80,000.00"]
    assert guardrails.numbers_supported("It costs $11,500 to $19,800.", facts)
    assert guardrails.numbers_supported("Entre 11 500 et 19.800 dollars pour 14 à 21 jours.", facts)
    assert guardrails.numbers_supported("280000 rupees, ١٤ days", facts)
    assert not guardrails.numbers_supported("It costs about $12,000.", facts)
    assert not guardrails.numbers_supported("You save 60%.", facts)


def test_quotes_ignore_case_accents_and_punctuation_but_not_content():
    source = "Haemoglobin: 13.4 g/dL\nCreatinine 0.8 mg/dL"
    assert guardrails.quoted_from("13.4 g/dl", source)
    assert guardrails.quoted_from("haemoglobin", source)
    assert not guardrails.quoted_from("14.3 g/dL", source)
    assert not guardrails.quoted_from("", source)
