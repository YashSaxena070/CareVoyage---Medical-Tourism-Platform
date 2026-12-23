import io

import pytest
from PIL import Image

from app.services import ocr
from app.services.extraction import by_rules
from app.services.ocr import Reading
from tests.conftest import make_pdf

LAB = """Blood test results
Patient: Margaret Holloway
Date of birth: 14/03/1958
Report date: 2026-03-14
Issued by: Northgate Clinic, Leeds
Haemoglobin 13.4 g/dL
Creatinine: 0.8 mg/dL
HbA1c 5.6 %
INR 1.0
Requested by Dr. Helen Marsh"""
PRESCRIPTION = """Medication list
Patient: Daniel Whitford
Date: 3 November 2026
Aspirin 81 mg once a day
Atorvastatin 40 mg once a day in the evening
Metoprolol 50 mg twice a day"""


def send(client, data, name="document"):
    return client.post("/v1/documents/extract", files={"file": (name, data, "application/octet-stream")})


def values(reply, code):
    return {f["label"]: f["value"] for f in reply["fields"] if f["code"] == code}


def test_reads_a_lab_report(client):
    reply = send(client, make_pdf(LAB, "Second page")).json()
    assert reply["detectedType"] == "LAB_REPORT"
    assert reply["confidence"] >= 0.7
    assert reply["pages"] == 2
    assert values(reply, "RESULT") == {"Haemoglobin": "13.4 g/dL", "Creatinine": "0.8 mg/dL", "HbA1c": "5.6 %", "INR": "1.0"}
    assert values(reply, "REPORT_DATE") == {"Report date": "2026-03-14"}
    assert values(reply, "PATIENT_NAME") == {"Name on the document": "Margaret Holloway"}
    assert values(reply, "ISSUER") == {"Issued by": "Northgate Clinic, Leeds"}
    assert "Helen Marsh" in values(reply, "DOCTOR")["Doctor named"]
    assert not any(word in " ".join(reply["summary"]).lower() for word in ("normal", "high", "low", "good"))


def test_reads_a_prescription(client):
    reply = send(client, make_pdf(PRESCRIPTION)).json()
    assert reply["detectedType"] == "PRESCRIPTION"
    assert values(reply, "MEDICINE") == {
        "Aspirin": "81 mg once a day", "Atorvastatin": "40 mg once a day in the evening", "Metoprolol": "50 mg twice a day",
    }  # fmt: skip
    assert values(reply, "REPORT_DATE") == {"Report date": "2026-11-03"}


@pytest.mark.parametrize(
    ("text", "kind", "when"),
    [
        (
            "Entlassungsbericht\nKlinikum Nordstadt\nDatum: 04.05.2026\nDer Patient wurde nach Hause entlassen. Diagnose: Coxarthrose",
            "DISCHARGE_SUMMARY",
            "2026-05-04",
        ),
        (
            "Compte rendu d'IRM\nClinique du Parc\nDate : 12 mars 2026\nIRM du rachis lombaire sans injection",
            "IMAGING_REPORT",
            "2026-03-12",
        ),
        (
            "MRI report left knee\nReport date: March 9, 2026\nComplete tear of the anterior cruciate ligament",
            "IMAGING_REPORT",
            "2026-03-09",
        ),
        ("تقرير طبي\nالتاريخ: 2026-02-01\nالتشخيص: خشونة في مفصل الركبة وألم عند المشي", "MEDICAL_REPORT", "2026-02-01"),
        ("Operation report\nDate: 03/04/2026\nTotal knee replacement on the right side was performed", "TREATMENT_RECORD", "03/04/2026"),
    ],
)
def test_other_kinds_and_languages(text, kind, when):
    reply = by_rules(Reading(text=text, source="TEXT"))
    assert reply.detected_type == kind
    assert {f.value for f in reply.fields if f.code == "REPORT_DATE"} == {when}


def test_unclear_documents_are_not_guessed():
    reply = by_rules(Reading(text="Dear Sir or Madam, please find the brochure of our hotel attached to this letter.", source="TEXT"))
    assert reply.detected_type == "OTHER"
    assert reply.confidence < 0.5
    assert any("not certain" in w for w in reply.warnings)


def test_a_protected_pdf_is_reported(client):
    reply = send(client, make_pdf(LAB, encrypt="secret")).json()
    assert reply["fields"] == []
    assert "password" in reply["warnings"][0]


def test_a_damaged_pdf_does_not_break_the_service(client):
    answer = send(client, b"%PDF-1.7 this is not really a pdf")
    assert answer.status_code == 200
    assert answer.json()["confidence"] == 0


def test_a_photo_without_text_recognition_is_explained(client, monkeypatch):
    monkeypatch.setattr(ocr, "available", lambda: False)
    out = io.BytesIO()
    Image.new("RGB", (60, 40), "white").save(out, "PNG")
    reply = send(client, out.getvalue()).json()
    assert reply["detectedType"] == "OTHER"
    assert "not installed" in reply["warnings"][0]


def test_a_photo_with_text_recognition(client, monkeypatch):
    monkeypatch.setattr(ocr, "available", lambda: True)
    monkeypatch.setattr(ocr.pytesseract, "image_to_string", lambda *a, **k: LAB)
    out = io.BytesIO()
    Image.new("RGB", (60, 40), "white").save(out, "JPEG")
    reply = send(client, out.getvalue()).json()
    assert reply["detectedType"] == "LAB_REPORT"
    assert any("Compare the values with the original" in w for w in reply["warnings"])


@pytest.mark.parametrize("data", [b"MZ\x90\x00 program", b"<html></html>", b"GIF89a...."])
def test_other_files_are_refused(client, data):
    assert send(client, data, "report.pdf").status_code == 415


def test_an_empty_file_is_refused(client):
    assert send(client, b"").status_code == 400


READING = {
    "document_type": "LAB_REPORT",
    "type_is_clear": True,
    "report_date": "2026-03-14",
    "entries": [
        {"label": "Haemoglobin", "value": "13.4 g/dL", "kind": "RESULT"},
        {"label": "Creatinine", "value": "8.0 mg/dL", "kind": "RESULT"},
        {"label": "Vitamin D", "value": "0.8 mg/dL", "kind": "RESULT"},
    ],
    "summary": ["A blood test report with four values."],
}


def test_the_model_sees_no_identity_and_its_inventions_are_dropped(model_client, fake):
    fake.answer = READING
    reply = send(model_client, make_pdf(LAB)).json()
    assert reply["engine"] == "claude-opus-5-6"
    for secret in ("Margaret", "Holloway", "1958", "Marsh"):
        assert secret not in fake.sent
    assert values(reply, "RESULT") == {"Haemoglobin": "13.4 g/dL"}
    assert values(reply, "PATIENT_NAME") == {"Name on the document": "Margaret Holloway"}


def test_a_judging_summary_is_replaced(model_client, fake):
    fake.answer = {**READING, "summary": ["The results look normal."]}
    reply = send(model_client, make_pdf(LAB)).json()
    assert "normal" not in " ".join(reply["summary"])
    assert reply["summary"][0].startswith("A lab report")
