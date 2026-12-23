import pytest

from app.services.redaction import redact


@pytest.mark.parametrize(
    ("text", "secret"),
    [
        ("Write to jane.doe+care@mail.example.co.uk please", "jane.doe"),
        ("Call me on +44 7700 900118", "7700"),
        ("Tel: (020) 7946 0958", "7946"),
        ("Passport no: X1234567", "X1234567"),
        ("NHS number 943 476 5919", "943 476"),
        ("Date of birth: 14/03/1958", "1958"),
        ("DOB 14 March 1958, seen in clinic", "March 1958"),
        ("Geburtsdatum: 14.03.1958", "1958"),
        ("Patient: Margaret Holloway\nReport", "Holloway"),
        ("Nom : Claire Dubois\nCompte rendu", "Dubois"),
        ("Reviewed with Dr. Thomas Elavumkal today", "Elavumkal"),
        ("My name is Daniel Whitford and I need help", "Whitford"),
        ("Address: 12 Rose Lane, Leeds", "Rose Lane"),
        ("Card 4111 1111 1111 1111", "4111"),
        ("اسم المريض: ليلى الحربي\nتقرير", "الحربي"),
        ("See https://example.org/file/123", "example.org"),
    ],
)
def test_identifiers_are_removed(text, secret):
    assert secret not in redact(text).text


def test_a_name_is_removed_everywhere_once_it_is_known():
    text = "Patient: Margaret Holloway\nMs Holloway walked 300 metres. Holloway has no fever. Margaret sleeps well."
    clean = redact(text)
    assert "Holloway" not in clean.text
    assert "Margaret" not in clean.text
    assert "walked 300 metres" in clean.text
    assert clean.counts["NAME"] >= 4


def test_medical_values_and_ordinary_words_stay():
    text = (
        "Haemoglobin 13.4 g/dL\nReport date: 2026-03-14\nMRI of the left knee, 1.5 T\nMetoprolol 50 mg twice a day\nStay of 14 to 21 days"
    )
    assert redact(text).text == text
    assert redact(text).counts == {}
