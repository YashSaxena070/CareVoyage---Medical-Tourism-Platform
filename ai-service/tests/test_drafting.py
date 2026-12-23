import re

import pytest

LANGUAGES = ["en", "fr", "de", "ar"]
FACTS = {
    "DOCUMENTS_MISSING": [("document", "MRI report"), ("document", "Blood test results")],
    "INQUIRY_UPDATE": [("reference", "INQ-2026-1007"), ("status", "with hospital"), ("treatment", "Spinal fusion")],
    "CONSULTATION": [("doctor", "Dr. Ananya Raghunath"), ("hospital", "Samavani Institute"), ("time", "12 January 2027, 09:30")],
    "QUOTATION": [("reference", "QUO-2026-1021"), ("hospital", "Harbourline Heart Institute"), ("valid_until", "3 February 2027")],
    "TRAVEL_PLAN": [("city", "Kochi"), ("arrival", "8 January 2027"), ("departure", "9 February 2027")],
    "PAYMENT_REMINDER": [("invoice", "INV-2026-1032"), ("amount", "₹40,110.00"), ("due", "4 January 2027")],
    "FOLLOW_UP": [("follow_up", "Six-month check"), ("due", "1 January 2027")],
    "GENERAL": [],
}
COST_FACTS = [
    ("home", "$30,000 to $50,000"), ("treatment_in_india", "$3,300 to $6,100"), ("Flights", "$880 to $1,640"), ("total_in_india", "$5,600 to $10,900"),
    ("typical_saving", "$31,750 (79%)"), ("travellers", "2"), ("stay_days", "14 to 21"), ("home_source", "Public price survey (demo data)"),
]  # fmt: skip


def facts(pairs):
    return [{"label": label, "value": value} for label, value in pairs]


def draft(client, purpose, language="en", pairs=None, **more):
    body = {"purpose": purpose, "language": language, "facts": facts(FACTS[purpose] if pairs is None else pairs), **more}
    answer = client.post("/v1/message-draft", json=body)
    assert answer.status_code == 200, answer.text
    return answer.json()


@pytest.mark.parametrize("language", LANGUAGES)
@pytest.mark.parametrize("purpose", FACTS)
def test_every_message_is_complete(client, purpose, language):
    text = draft(client, purpose, language)["text"]
    assert text.count("{{patient}}") == text.count("{{coordinator}}") == 1
    assert not re.search(r"(?<!\{)\{(?!\{)|None|!\w", text), text
    for label, value in FACTS[purpose]:
        # The status is translated, everything else is copied
        assert label == "status" or value in text


@pytest.mark.parametrize("language", LANGUAGES)
@pytest.mark.parametrize("purpose", FACTS)
def test_missing_facts_leave_no_gaps(client, purpose, language):
    text = draft(client, purpose, language, pairs=[])["text"]
    assert "{" not in text.replace("{{patient}}", "").replace("{{coordinator}}", "")
    assert len(text) > 60


def test_the_status_is_written_in_the_language_of_the_patient(client):
    assert "wird vom Krankenhaus geprüft" in draft(client, "INQUIRY_UPDATE", "de")["text"]
    assert "with hospital" not in draft(client, "INQUIRY_UPDATE", "fr")["text"]


def test_the_note_of_the_coordinator_is_kept_word_for_word(client):
    text = draft(client, "GENERAL", note="The driver waits at gate 4.")["text"]
    assert "The driver waits at gate 4." in text
    assert "how you are doing" not in text


GOOD = "Hello {{patient}},\n\nYour travel plan for Kochi is ready.\n\nKind regards,\n{{coordinator}}"


def test_the_model_is_used_only_with_consent(model_client, fake):
    fake.answer = {"text": GOOD}
    assert draft(model_client, "TRAVEL_PLAN", allowModel=False)["engine"] == "rules"
    assert fake.calls == []
    assert draft(model_client, "TRAVEL_PLAN", allowModel=True)["engine"] == "claude-opus-5-6"


@pytest.mark.parametrize(
    "bad",
    [
        "Hello Margaret,\n\nAll is ready.\n\n{{coordinator}}", GOOD.replace("Kochi", "Kochi on 24 December"), GOOD.replace("is ready", "is ready. You should take aspirin before the flight"),
        GOOD + "\n{{phone}}", "Hello {{patient}}, [NAME] waits for you. {{coordinator}}",
    ],
)  # fmt: skip
def test_a_bad_model_draft_is_replaced(model_client, fake, bad):
    fake.answer = {"text": bad}
    reply = draft(model_client, "TRAVEL_PLAN", allowModel=True)
    assert reply["engine"] == "rules"
    assert "Kochi" in reply["text"]


def explain(client, language="en", pairs=COST_FACTS, saves=True):
    body = {
        "language": language,
        "treatment": "Total knee replacement",
        "country": "United States",
        "savingsLikely": saves,
        "facts": facts(pairs),
    }
    answer = client.post("/v1/cost-explainer", json=body)
    assert answer.status_code == 200, answer.text
    return answer.json()


@pytest.mark.parametrize("language", LANGUAGES)
def test_the_cost_explanation_copies_the_amounts(client, language):
    text = explain(client, language)["text"]
    for amount in ("$30,000", "$50,000", "$3,300", "$6,100", "$5,600", "$10,900", "$31,750 (79%)", "Public price survey (demo data)"):
        assert amount in text
    assert "{" not in text


def test_no_saving_is_claimed_when_there_is_none(client):
    text = explain(client, pairs=[f for f in COST_FACTS if f[0] != "typical_saving"], saves=False)["text"]
    assert "not clearly lower" in text
    assert "typical difference" not in text


def test_a_missing_benchmark_is_said_openly(client):
    pairs = [("home", "not available"), *[f for f in COST_FACTS if f[0] not in ("home", "typical_saving", "home_source")]]
    text = explain(client, pairs=pairs, saves=False)["text"]
    assert "do not have a reliable home benchmark" in text
    assert "not available" not in text


@pytest.mark.parametrize("language", LANGUAGES)
def test_a_total_without_travel_costs_is_not_called_everything(client, language):
    pairs = [("home", "€14,000 to €19,000"), ("treatment_in_india", "€3,300 to €6,100"), ("CareVoyage service fee", "€290 to €420"),
             ("treatment_and_fee_without_travel", "€3,590 to €6,520"), ("travellers", "2"), ("stay_days", "14 to 21"), ("home_source", "Tariff")]  # fmt: skip
    text = explain(client, language, pairs=pairs, saves=False)["text"]
    assert "€3,590" in text and "€6,520" in text and "{" not in text
    word = {
        "en": "Flights, visa and accommodation are not included",
        "fr": "ne sont pas compris",
        "de": "sind nicht enthalten",
        "ar": "ولا يشمل ذلك",
    }[language]
    assert word in text
    # Neither a saving nor its absence can be claimed, and the stay is no part of this figure
    assert "14" not in text.replace("14,000", "")
    assert not any(claim in text for claim in ("not clearly lower", "pas nettement inférieur", "nicht klar unter", "ليست أقل بوضوح"))


def test_an_invented_amount_is_never_shown(model_client, fake):
    fake.answer = {"text": "It costs $30,000 to $50,000 at home and only $2,000 in India."}
    reply = explain(model_client)
    assert reply["engine"] == "rules"
    assert "$2,000" not in reply["text"]
    fake.answer = {"text": "It costs $30,000 to $50,000 at home and $3,300 to $6,100 in India. These are estimates."}
    assert explain(model_client)["engine"] == "claude-opus-5-6"
