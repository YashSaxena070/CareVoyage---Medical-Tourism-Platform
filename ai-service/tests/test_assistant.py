import pytest

from app.services import guardrails
from app.services.pages import PAGES
from app.services.texts import GREETING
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


@pytest.mark.parametrize(
    ("question", "language", "expected"),
    [
        ("How does it work?", "en", "plans treatment in India with you"),
        ("How does the process work?", "en", "plans treatment in India with you"),
        ("How does CareVoyage work?", "en", "plans treatment in India with you"),
        ("What are the steps?", "en", "plans treatment in India with you"),
        ("How do I get started?", "en", "plans treatment in India with you"),
        ("What happens next?", "en", "plans treatment in India with you"),
        ("What is CareVoyage?", "en", "plans treatment in India with you"),
        ("Qu'est-ce que CareVoyage ?", "fr", "une agence qui organise"),
        ("Was ist CareVoyage?", "de", "eine Agentur"),
        ("ما هي CareVoyage؟", "ar", "وكالة"),
        ("Comment ça marche ?", "fr", "une agence qui organise"),
        ("Quelles sont les étapes ?", "fr", "une agence qui organise"),
        ("Comment ça se passe ?", "fr", "une agence qui organise"),
        ("Wie funktioniert das?", "de", "eine Agentur"),
        ("Wie läuft das ab?", "de", "eine Agentur"),
        ("Was ist der erste Schritt?", "de", "eine Agentur"),
        ("كيف تعمل CareVoyage؟", "ar", "وكالة"),
        ("ما هي الخطوات؟", "ar", "وكالة"),
    ],
)
def test_explains_the_journey_in_the_language_of_the_visitor(client, question, language, expected):
    reply = ask(client, question, language)
    assert expected in reply["answer"], reply["answer"]
    assert [link["href"] for link in reply["links"]] == ["/how-it-works", "/consultation"]


@pytest.mark.parametrize(
    ("question", "language", "link"),
    [
        ("Who are you?", "en", "/how-it-works"),
        ("How do I start my treatment?", "en", "/how-it-works"),
        ("What treatments do you offer?", "en", "/treatments"),
        ("Which hospitals do you work with?", "en", "/hospitals"),
        ("Can I choose my doctor?", "en", "/doctors"),
        ("How do I book?", "en", "/consultation"),
        ("Can I book an appointment with a doctor?", "en", "/consultation"),
        ("How can I contact you?", "en", "/contact"),
        ("Where are you located?", "en", "/contact"),
        ("Can I talk to someone?", "en", "/contact"),
        ("How do I create an account?", "en", "/register"),
        ("How do I sign up?", "en", "/register"),
        ("How do I log into my account?", "en", "/login"),
        ("I forgot my password", "en", "/login"),
        ("What is this website?", "en", "/how-it-works"),
        ("Can I compare prices?", "en", "/compare"),
        ("Is it cheaper than in the UK?", "en", "/compare"),
        ("What documents do I need?", "en", "/faq"),
        ("Qui êtes-vous ?", "fr", "/how-it-works"),
        ("Quels traitements proposez-vous ?", "fr", "/treatments"),
        ("Avec quels hôpitaux travaillez-vous ?", "fr", "/hospitals"),
        ("Comment prendre rendez-vous ?", "fr", "/consultation"),
        ("Comment vous contacter ?", "fr", "/contact"),
        ("J'ai oublié mon mot de passe", "fr", "/login"),
        ("Quels documents faut-il envoyer ?", "fr", "/faq"),
        ("Wer sind Sie?", "de", "/how-it-works"),
        ("Welche Behandlungen bieten Sie an?", "de", "/treatments"),
        ("Mit welchen Krankenhäusern arbeiten Sie zusammen?", "de", "/hospitals"),
        ("Welche Ärzte gibt es?", "de", "/doctors"),
        ("Wie kann ich einen Termin vereinbaren?", "de", "/consultation"),
        ("Wie kann ich Sie erreichen?", "de", "/contact"),
        ("Wie melde ich mich an?", "de", "/login"),
        ("Welche Unterlagen brauchen Sie?", "de", "/faq"),
        ("من أنتم؟", "ar", "/how-it-works"),
        ("ما هي العلاجات المتوفرة؟", "ar", "/treatments"),
        ("ما هي المستشفيات الشريكة؟", "ar", "/hospitals"),
        ("كيف أحجز موعدًا؟", "ar", "/consultation"),
        ("كيف أتصل بكم؟", "ar", "/contact"),
        ("كيف أسجل الدخول؟", "ar", "/login"),
        ("كيف أنشئ حسابًا؟", "ar", "/register"),
        ("ما هي الوثائق المطلوبة؟", "ar", "/faq"),
    ],
)
def test_basic_questions_lead_to_their_page_in_the_language_of_the_visitor(client, question, language, link):
    reply = ask(client, question, language)
    page = next(page for page in PAGES if page.link == link)
    assert reply["answer"] == page.answer[language]
    assert reply["links"][0] == {"label": page.label[language], "href": link}


@pytest.mark.parametrize(
    ("question", "expected"),
    [
        ("Is CareVoyage a hospital?", "medical facilitation agency"),
        ("How do you check your hospitals?", "reviewed the profile and credentials"),
        ("Can I trust your doctors?", "reviewed the profile and credentials"),
        ("Do you have doctors who speak French?", "arrange an interpreter"),
        ("Who can see my documents?", "Only you, your assigned coordinator"),
        ("Why do you need my passport?", "We check your identity"),
        ("Do you help with hotels?", "We look for rooms near the hospital"),
        ("How much is the visa?", "e-Medical visa"),
        ("Was kostet das Visum?", "e-Medical visa"),
        ("Will someone pick me up at the airport?", "and a driver"),
        ("Do the hospitals have certificates?", "certificate number"),
        ("Est-ce que je peux payer par carte ?", "We invoice our service fee"),
        ("Est-ce que c'est sûr ?", "reviewed the profile and credentials"),
    ],
)
def test_a_question_with_a_topic_of_its_own_gets_more_than_a_page(client, question, expected):
    answer = ask(client, question)["answer"]
    assert expected in answer, answer


def test_an_answer_from_the_faq_shows_which_question_it_belongs_to(client):
    assert ask(client, "Is a video call possible before the trip?")["answer"].startswith("Can I speak to a doctor before I travel?\nYes.")


@pytest.mark.parametrize("text", ["Good morning", "Thanks!", "I need help", "J'ai besoin d'aide", "Ich brauche Hilfe", "السلام عليكم"])
def test_a_greeting_or_a_call_for_help_is_told_what_can_be_asked(client, text):
    assert ask(client, text)["answer"] == GREETING["en"]


def test_a_word_that_is_everywhere_chooses_no_entry(client):
    assert ask(client, "Is treatment in India trendy?")["links"][-1]["href"] == "/contact"


def test_the_pages_have_every_language():
    for page in PAGES:
        assert set(page.answer) == set(page.label) == {"en", "fr", "de", "ar"}, page.link
        assert not guardrails.gives_medical_advice(page.answer["en"])


@pytest.mark.parametrize(
    ("question", "language", "expected"),
    [
        ("How long does it take?", "en", "how soon your reports are complete"),
        ("When can I travel?", "en", "how soon your reports are complete"),
        ("Combien de temps cela prend-il ?", "fr", "how soon your reports are complete"),
        ("Wie lange dauert es?", "de", "how soon your reports are complete"),
        ("كم من الوقت يستغرق ذلك؟", "ar", "how soon your reports are complete"),
        ("How long will I be in India?", "en", "Your doctor decides when you are fit to fly"),
        ("Combien de temps dois-je rester en Inde ?", "fr", "Your doctor decides when you are fit to fly"),
        ("Wie lange muss ich in Indien bleiben?", "de", "Your doctor decides when you are fit to fly"),
        ("كم مدة الإقامة في الهند؟", "ar", "Your doctor decides when you are fit to fly"),
        ("How does payment work?", "en", "after you accept a quotation"),
        ("How does the visa process work?", "en", "e-Medical visa"),
    ],
)
def test_tells_questions_about_time_and_procedures_apart(client, question, language, expected):
    assert expected in ask(client, question, language)["answer"]


def test_a_question_about_time_is_not_a_question_about_money(client):
    assert ask(client, "Combien de temps dure une prothèse du genou ?", "fr")["links"][0]["href"] == "/treatments/total-knee-replacement"


@pytest.mark.parametrize("question", ["How does insurance work?", "Does the wifi work?", "What is the first name of your manager?"])
def test_words_about_the_journey_do_not_find_unrelated_entries(client, question):
    assert ask(client, question)["links"][-1]["href"] == "/contact"


def test_cost_questions_lead_to_the_comparison_and_name_no_price(client):
    reply = ask(client, "How much does a knee replacement cost?")
    assert "comparison page" in reply["answer"]
    assert not any(c.isdigit() for c in reply["answer"])
    assert [link["href"] for link in reply["links"]] == ["/compare?treatment=total-knee-replacement", "/treatments/total-knee-replacement"]
    assert ask(client, "Was kostet eine neue Hüfte?", "de")["links"][0]["href"] == "/compare?treatment=total-hip-replacement"
    assert ask(client, "كم تكلفة زراعة الكبد؟", "ar")["links"][0]["href"] == "/compare?treatment=liver-transplant"


@pytest.mark.parametrize(
    ("question", "language", "expected"),
    [
        ("How much does it cost?", "en", "shows estimates for your country"),
        ("What does treatment in India cost?", "en", "shows estimates for your country"),
        ("Is it expensive?", "en", "shows estimates for your country"),
        ("Combien ça coûte ?", "fr", "des estimations pour votre pays"),
        ("Est-ce que c'est cher ?", "fr", "des estimations pour votre pays"),
        ("Was kostet eine Behandlung in Indien?", "de", "Schätzungen für Ihr Land"),
        ("Wie viel kostet das?", "de", "Schätzungen für Ihr Land"),
        ("كم يكلف العلاج في الهند؟", "ar", "تقديرات لبلدك"),
        ("كم التكلفة؟", "ar", "تقديرات لبلدك"),
    ],
)
def test_general_cost_questions_lead_to_the_comparison(client, question, language, expected):
    reply = ask(client, question, language)
    assert expected in reply["answer"], reply["answer"]
    assert [link["href"] for link in reply["links"]] == ["/compare"]


def test_a_cost_question_continues_the_conversation(client):
    history = [
        {"role": "USER", "text": "Tell me about a knee replacement"},
        {"role": "ASSISTANT", "text": "An artificial joint replaces the worn knee."},
    ]
    assert ask(client, "And how much does it cost?", history=history)["links"][0]["href"] == "/compare?treatment=total-knee-replacement"


def test_costs_are_not_left_to_the_model(model_client, fake):
    fake.answer = {"answer": "I do not have that information.", "sources": [], "needs_person": True}
    assert (
        ask(model_client, "What does a knee replacement cost in India?")["links"][0]["href"] == "/compare?treatment=total-knee-replacement"
    )
    assert ask(model_client, "Is it expensive?")["links"][0]["href"] == "/compare"
    assert fake.calls == []
    # Other questions with a word about money still reach it
    ask(model_client, "Does the price include a translator?")
    assert len(fake.calls) == 1


def test_a_treatment_question_shows_the_treatment(client):
    reply = ask(client, "Tell me about cataract surgery")
    assert "clouded lens" in reply["answer"]
    assert reply["links"][0] == {"label": "Cataract surgery", "href": "/treatments/cataract-surgery"}


@pytest.mark.parametrize(
    ("text", "language"), [("Hello", "en"), ("Can you help me?", "en"), ("Bonjour, merci", "fr"), ("Guten Tag", "de"), ("مرحباً", "ar")]
)
def test_small_talk_gets_an_introduction(client, text, language):
    assert "CareVoyage" in ask(client, text, language)["answer"]


def test_an_illness_leads_to_the_list_and_not_to_one_treatment(client):
    reply = ask(client, "Do you offer cancer treatment?")
    assert "Breast cancer surgery, Colorectal surgery" in reply["answer"]
    assert "A doctor decides" in reply["answer"]
    assert [link["href"] for link in reply["links"]] == ["/treatments/breast-cancer-surgery", "/treatments/colorectal-surgery"]


def test_symptoms_are_for_a_doctor(client):
    assert ask(client, "My hip hurts at night, what can you do?")["links"][0]["href"] == "/consultation"
    assert ask(client, "أشعر بألم في الورك ليلاً", "ar")["links"][0]["href"] == "/consultation"


def test_the_arabic_word_for_how_much_is_not_a_symptom(client):
    assert "e-Medical visa" in ask(client, "كم تكلفة التأشيرة؟", "ar")["answer"]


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
