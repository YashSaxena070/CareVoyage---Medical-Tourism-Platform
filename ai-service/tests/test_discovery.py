import pytest

from tests.conftest import CITIES, TREATMENTS


def find(client, query, language="en"):
    answer = client.post("/v1/discovery", json={"query": query, "language": language, "treatments": TREATMENTS, "cities": CITIES})
    assert answer.status_code == 200, answer.text
    return answer.json()


@pytest.mark.parametrize(
    ("query", "language", "slug", "city"),
    [
        ("I need a new knee in Bangalore", "en", "total-knee-replacement", "Bengaluru"),
        ("hip replacement near Delhi", "en", "total-hip-replacement", "Gurugram"),
        ("bypass surgery", "en", "coronary-artery-bypass-surgery", None),
        ("IVF in Pune", "en", "ivf-cycle", "Pune"),
        ("shoulder arthroscopy", "en", "shoulder-arthroscopy", None),
        ("prothèse de hanche à Cochin", "fr", "total-hip-replacement", "Kochi"),
        ("greffe de rein", "fr", "kidney-transplant", None),
        ("Ich suche eine Klinik für ein künstliches Kniegelenk", "de", "total-knee-replacement", None),
        ("Zahnimplantate in Jaipur", "de", "dental-implants", "Jaipur"),
        ("أريد زراعة الأسنان في جايبور", "ar", "dental-implants", "Jaipur"),
        ("عملية استبدال مفصل الركبة", "ar", "total-knee-replacement", None),
        ("أطفال الأنابيب", "ar", "ivf-cycle", None),
    ],
)
def test_finds_named_treatments_and_cities(client, query, language, slug, city):
    reply = find(client, query, language)
    assert (reply["treatmentSlug"], reply["city"]) == (slug, city)
    assert reply["engine"] == "rules"


@pytest.mark.parametrize(
    ("query", "language"),
    [
        ("My knee hurts when I climb stairs", "en"), ("I have back pain and my leg is numb", "en"), ("J'ai mal au genou depuis un an", "fr"),
        ("Mein Knie tut weh", "de"), ("ركبتي تؤلمني", "ar"),
    ],
)  # fmt: skip
def test_symptoms_never_lead_to_a_treatment(client, query, language):
    assert find(client, query, language)["treatmentSlug"] is None


def test_an_area_of_the_body_lists_the_options_and_leaves_the_choice_open(client):
    reply = find(client, "knee surgery in Hyderabad")
    assert reply["treatmentSlug"] is None
    assert reply["city"] == "Hyderabad"
    assert "Total knee replacement" in reply["explanation"]
    assert "ACL reconstruction" in reply["explanation"]
    assert "doctor" in reply["explanation"]


def test_two_named_treatments_are_not_decided_here(client):
    reply = find(client, "cataract or lasik?")
    assert reply["treatmentSlug"] is None
    assert "Cataract surgery" in reply["explanation"]


def test_only_a_city(client):
    reply = find(client, "hospitals in Mumbai")
    assert (reply["treatmentSlug"], reply["city"]) == (None, "Mumbai")


def test_nothing_found(client):
    assert "did not find" in find(client, "hello there")["explanation"]


def test_model_answers_are_checked_against_the_catalogue(model_client, fake):
    fake.answer = {
        "explanation": "These hospitals offer it. A doctor decides.",
        "treatment_slug": "total-knee-replacement",
        "city": "kochi",
    }
    reply = find(model_client, "I want the operation where the knee joint is swapped, in Kochi")
    assert (reply["treatmentSlug"], reply["city"], reply["engine"]) == ("total-knee-replacement", "Kochi", "claude-opus-5-6")

    fake.answer = {"explanation": "Try this one.", "treatment_slug": "miracle-cure", "city": None}
    assert find(model_client, "bypass")["engine"] == "rules"
    fake.answer = {"explanation": "In Goa.", "treatment_slug": None, "city": "Goa"}
    assert find(model_client, "bypass")["engine"] == "rules"


def test_a_model_may_not_choose_a_treatment_for_symptoms(model_client, fake):
    fake.answer = {"explanation": "A knee replacement helps.", "treatment_slug": "total-knee-replacement", "city": None}
    reply = find(model_client, "My knee hurts a lot")
    assert reply["treatmentSlug"] is None
    assert reply["engine"] == "rules"
