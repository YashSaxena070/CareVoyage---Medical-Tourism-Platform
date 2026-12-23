import pytest

from tests.conftest import KNOWLEDGE


def ask(client, text, language="en", history=()):
    messages = [*history, {"role": "USER", "text": text}]
    answer = client.post("/v1/assistant", json={"messages": messages, "language": language, "knowledge": KNOWLEDGE})
    assert answer.status_code == 200, answer.text
    return answer.json()


@pytest.mark.parametrize(
    ("question", "language", "expected"),
    [
        ("Do I need a visa?", "en", "e-Medical visa"),
        ("Can my wife come with me?", "en", "how many people will travel"),
        ("Who sees my medical records?", "en", "Only you, your assigned coordinator"),
        ("How are my files protected?", "en", "encrypted"),
        ("What are your fees?", "en", "service fee"),
        ("which currency do I pay in", "en", "Indian rupees"),
        ("Can I talk to a doctor before travelling?", "en", "video consultation"),
        ("What happens when I am back home?", "en", "follow-ups"),
        ("How long do I have to stay in India?", "en", "indicative range"),
        ("How do you verify the hospitals?", "en", "administrator has reviewed"),
        ("Why do you want my passport?", "en", "identity check"),
        ("How do I pay the hospital?", "en", "paid directly to the hospital"),
        ("Do I have to pay you before treatment?", "en", "after you accept a quotation"),
        ("Is there someone who can translate for me?", "en", "interpreter"),
        ("Est-ce qu'il y a un interprète ?", "fr", "interpreter"),
        ("Was passiert nach der Rückkehr?", "de", "follow-ups"),
        ("Sprechen die Ärzte Deutsch oder gibt es einen Dolmetscher?", "de", "interpreter"),
        ("هل يمكن أن ترافقني عائلتي؟", "ar", "how many people will travel"),
        ("ما هي رسوم الخدمة؟", "ar", "service fee"),
        ("Ai-je besoin d'un visa ?", "fr", "e-Medical visa"),
        ("Qui peut voir mon dossier médical ?", "fr", "Only you, your assigned coordinator"),
        ("Puis-je parler à un médecin avant le voyage ?", "fr", "video consultation"),
        ("Brauche ich ein Visum für Indien?", "de", "e-Medical visa"),
        ("Kann meine Frau mitkommen?", "de", "how many people will travel"),
        ("Wer kann meine Befunde sehen?", "de", "Only you, your assigned coordinator"),
        ("Wie hoch sind Ihre Gebühren?", "de", "service fee"),
        ("هل أحتاج إلى تأشيرة للعلاج في الهند؟", "ar", "e-Medical visa"),
        ("هل يمكنني التحدث مع طبيب قبل السفر؟", "ar", "video consultation"),
        ("من يمكنه رؤية تقاريري الطبية؟", "ar", "Only you, your assigned coordinator"),
    ],
)
def test_finds_the_right_entry(client, question, language, expected):
    reply = ask(client, question, language)
    assert expected in reply["answer"], reply["answer"]
    assert reply["engine"] == "rules"
    assert reply["links"][0]["href"] == "/faq"


def test_cost_questions_lead_to_the_comparison_and_name_no_price(client):
    reply = ask(client, "How much does a knee replacement cost?")
    assert "comparison page" in reply["answer"]
    assert not any(c.isdigit() for c in reply["answer"])
    assert [link["href"] for link in reply["links"]] == ["/compare?treatment=total-knee-replacement", "/treatments/total-knee-replacement"]
    assert ask(client, "Was kostet eine neue Hüfte?", "de")["links"][0]["href"] == "/compare?treatment=total-hip-replacement"
    assert ask(client, "كم تكلفة زراعة الكبد؟", "ar")["links"][0]["href"] == "/compare?treatment=liver-transplant"


def test_a_treatment_question_shows_the_treatment(client):
    reply = ask(client, "Tell me about cataract surgery")
    assert "clouded lens" in reply["answer"]
    assert reply["links"][0] == {"label": "Cataract surgery", "href": "/treatments/cataract-surgery"}


@pytest.mark.parametrize(("text", "language"), [("Hello", "en"), ("Bonjour, merci", "fr"), ("Guten Tag", "de"), ("مرحباً", "ar")])
def test_small_talk_gets_an_introduction(client, text, language):
    assert "CareVoyage" in ask(client, text, language)["answer"]


def test_an_illness_leads_to_the_list_and_not_to_one_treatment(client):
    reply = ask(client, "Do you offer cancer treatment?")
    assert "Breast cancer surgery, Colorectal surgery" in reply["answer"]
    assert "A doctor decides" in reply["answer"]
    assert [link["href"] for link in reply["links"]] == ["/treatments/breast-cancer-surgery", "/treatments/colorectal-surgery"]


def test_symptoms_are_for_a_doctor(client):
    assert ask(client, "My hip hurts at night, what can you do?")["links"][0]["href"] == "/consultation"


def test_an_unrelated_question_is_not_answered_with_the_next_best_entry(client):
    assert ask(client, "Can I bring my dog to the hospital?")["links"][-1]["href"] == "/contact"


@pytest.mark.parametrize("language", ["en", "fr", "de", "ar", "es"])
def test_admits_what_it_does_not_know(client, language):
    reply = ask(client, "xyzzy plugh quux", language)
    assert [link["href"] for link in reply["links"]] == ["/faq", "/contact"]


def test_medical_questions_go_to_a_doctor_even_when_a_model_is_available(model_client, fake):
    fake.answer = {"answer": "You should take ibuprofen.", "sources": [], "needs_person": False}
    reply = ask(model_client, "Should I take ibuprofen for my knee?")
    assert "Only a doctor can answer that" in reply["answer"]
    assert reply["links"][0]["href"] == "/consultation"
    assert "emergency number" in ask(model_client, "I have chest pain")["answer"]
    assert fake.calls == []


def test_uses_the_model_and_links_only_to_known_pages(model_client, fake):
    titles = [k["title"] for k in KNOWLEDGE]
    fake.answer = {
        "answer": "Most visitors need one, and your coordinator helps with the papers.",
        "sources": [titles.index("Do I need a visa for treatment in India?"), 99, titles.index("Total knee replacement")],
        "needs_person": True,
    }
    reply = ask(model_client, "Do I need a visa for my knee replacement?")
    assert reply["engine"] == "claude-opus-5-6"
    assert [link["href"] for link in reply["links"]] == ["/faq", "/treatments/total-knee-replacement", "/contact"]


@pytest.mark.parametrize(
    "bad",
    [
        "A knee replacement costs about 4999 dollars.", "You are a good candidate for this surgery.", "", "Our success rate is 98 percent.",
    ],
)  # fmt: skip
def test_unsupported_answers_are_replaced_by_the_rules(model_client, fake, bad):
    fake.answer = {"answer": bad, "sources": [], "needs_person": False}
    reply = ask(model_client, "Do I need a visa?")
    assert reply["engine"] == "rules"
    assert "e-Medical visa" in reply["answer"]


def test_private_details_do_not_reach_the_model(model_client, fake):
    fake.answer = {"answer": "Your coordinator can help.", "sources": [], "needs_person": True}
    history = [{"role": "USER", "text": "My name is Daniel Whitford, +1 312 555 0168"}, {"role": "ASSISTANT", "text": "How can I help?"}]
    ask(model_client, "Can you write to daniel@example.com?", history=history)
    assert "Whitford" not in fake.sent
    assert "312 555" not in fake.sent
    assert "daniel@example.com" not in fake.sent
    assert "[EMAIL]" in fake.sent
