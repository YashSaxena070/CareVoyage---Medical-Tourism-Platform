"""Shared test helpers: a client with a valid token and a language model that answers whatever a test wants."""

import asyncio
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.dependencies import get_language_model
from app.main import app
from app.services.llm import LanguageModel

TOKEN = "dev-only-ai-token"

KNOWLEDGE = [
    {"title": t, "text": x, "link": link}
    for t, x, link in (
        ("How does CareVoyage work?", "CareVoyage is an agency that plans treatment in India with you. You create an account, confirm your identity, and describe the treatment you need with your reports. Once you agree, partner hospitals read them and a doctor talks to you by video. You receive written quotations, compare them and decide. Then your coordinator plans the visa, flights, a place near the hospital and a driver. After your return your doctor follows up with you.", "/faq"),
        ("Is CareVoyage a hospital?", "No. CareVoyage is a medical facilitation agency. We introduce you to partner hospitals in India, organise consultations and quotations, and look after travel and follow-up. Doctors and hospitals make every medical decision.", "/faq"),
        ("What does CareVoyage charge?", "We charge a service fee that is shown separately from hospital charges in every comparison and on its own invoice. Your hospital bill is never mixed with our fee.", "/faq"),
        ("Can I speak to a doctor before I travel?", "Yes. Once you submit an inquiry and agree to share your reports, a partner hospital reviews your case and offers times for a video consultation. Times are shown in your own time zone.", "/faq"),
        ("How long does it take until I can travel?", "That depends on how soon your reports are complete, when a doctor has time to speak to you, and how long your visa takes. Your dashboard always shows the current step, and your coordinator tells you what is still missing. How long you stay in India depends on the treatment: its page gives an indicative range.", "/faq"),
        ("Are the prices on this website quotations?", "No. Website prices are either market benchmarks or indicative hospital packages, and each one shows its source and when it was last checked. A quotation is prepared by a hospital for you personally after it has reviewed your case.", "/faq"),
        ("Why can the final bill differ from the quotation?", "A quotation is based on the information available before treatment. Findings during surgery, a longer stay or extra tests can change the cost. The quotation lists what is excluded and how long it is valid.", "/faq"),
        ("Which currency will I pay in?", "Hospitals quote in Indian rupees. We show an estimate in your currency together with the exchange rate, its provider and its time. Your bank or card may apply a different rate.", "/faq"),
        ("Who can see my medical records?", "Only you, your assigned coordinator, and the hospitals you have agreed to share them with for a specific inquiry. You can withdraw that consent at any time and access stops immediately.", "/faq"),
        ("Why do you need my passport?", "We check your identity before a hospital reviews your case and use it to help with visa paperwork. This is an identity check only. It says nothing about whether you are medically suitable for a treatment.", "/faq"),
        ("How are my files protected?", "Files are encrypted, scanned for malware and kept in private storage. They have no public address. Each download uses a link that stops working after two minutes, and every access is logged.", "/faq"),
        ("Do I need a visa for treatment in India?", "Most visitors do. Many nationalities can apply online for an e-Medical visa, and companions can apply for a medical attendant visa. Rules change, so always check the official Indian visa website. Your coordinator helps you prepare the documents.", "/faq"),
        ("Can a family member travel with me?", "Yes. Tell us how many people will travel with you. We look for rooms near the hospital that suit a companion and include them in the itinerary.", "/faq"),
        ("How long will I need to stay in India?", "It depends on the treatment and on how you recover. Each treatment page gives an indicative range. Your doctor decides when you are fit to fly.", "/faq"),
        ("How do you check hospitals and doctors?", "A hospital or doctor appears as verified only after an administrator has reviewed the profile and credentials. Accreditations are shown only when we hold a certificate number that is still valid.", "/faq"),
        ("What happens after I go home?", "Your doctor can schedule follow-ups with instructions. You answer in your dashboard, and your coordinator arranges a call if something needs attention. For an emergency, contact your local emergency services first.", "/faq"),
        ("What if the doctor says I am not suitable?", "Then the hospital will not issue a quotation for that treatment. The doctor explains why and may suggest tests or alternatives to discuss with your own doctor.", "/faq"),
        ("How and when do I pay?", "We invoice our service fee after you accept a quotation. You can pay it online or by bank transfer. Hospital charges are paid directly to the hospital under the payment terms in its quotation. We never ask for card details by email or message.", "/faq"),
        ("Can I get help with translation?", "Yes. Tell us which language you speak. We look for a doctor who speaks it or arrange an interpreter for consultations and your stay. You see the price of an interpreter before you agree to it.", "/faq"),
        ("Total knee replacement", "Replacement of a worn knee joint to relieve pain and improve movement. Specialty: Orthopedics. Usual stay in India: 14 to 21 days.", "/treatments/total-knee-replacement"),
        ("Total hip replacement", "Replacement of a worn hip joint. Specialty: Orthopedics. Usual stay in India: 14 to 21 days.", "/treatments/total-hip-replacement"),
        ("Cataract surgery", "Replacement of the clouded lens of the eye. Specialty: Ophthalmology. Usual stay in India: 5 to 7 days.", "/treatments/cataract-surgery"),
        ("Breast cancer surgery", "Removal of a breast tumour. Specialty: Oncology. Usual stay in India: 14 to 28 days.", "/treatments/breast-cancer-surgery"),
        ("Colorectal surgery", "Removal of a diseased part of the bowel. Specialty: Oncology. Usual stay in India: 14 to 21 days.", "/treatments/colorectal-surgery"),
        ("Liver transplant", "Transplant of a part of the liver from a living donor. Specialty: Organ transplantation. Usual stay in India: 60 to 90 days.", "/treatments/liver-transplant"),
    )
]  # fmt: skip

TREATMENTS = [
    {"slug": s, "name": n, "specialty": x}
    for s, n, x in (
        ("acl-reconstruction", "ACL reconstruction", "Orthopedics"),
        ("total-knee-replacement", "Total knee replacement", "Orthopedics"),
        ("total-hip-replacement", "Total hip replacement", "Orthopedics"),
        ("coronary-artery-bypass-surgery", "Coronary artery bypass surgery", "Cardiology"),
        ("coronary-angioplasty", "Coronary angioplasty and stent", "Cardiology"),
        ("heart-valve-replacement", "Heart valve replacement", "Cardiology"),
        ("cataract-surgery", "Cataract surgery", "Ophthalmology"),
        ("lasik-eye-surgery", "LASIK eye surgery", "Ophthalmology"),
        ("dental-implants", "Dental implants", "Dental treatments"),
        ("ivf-cycle", "IVF treatment cycle", "Fertility treatments"),
        ("hair-transplant", "Hair transplant", "Cosmetic and plastic surgery"),
        ("kidney-transplant", "Kidney transplant", "Organ transplantation"),
        ("shoulder-arthroscopy", "Shoulder arthroscopy", "Orthopedics"),
    )
]
CITIES = ["Bengaluru", "Chennai", "Gurugram", "Hyderabad", "Jaipur", "Kochi", "Mumbai", "Pune"]


class FakeMessages:
    """Stands in for the Anthropic client. `answer` is a dict for the schema, an exception, or a callable."""

    def __init__(self):
        self.answer = None
        self.stop_reason = "end_turn"
        self.delay = 0.0
        self.calls: list[dict] = []

    async def parse(self, **request):
        self.calls.append(request)
        if self.delay:
            await asyncio.sleep(self.delay)
        if isinstance(self.answer, Exception):
            raise self.answer
        parsed = request["output_format"].model_validate(self.answer) if self.stop_reason == "end_turn" else None
        usage = SimpleNamespace(input_tokens=10, cache_read_input_tokens=0, output_tokens=5)
        return SimpleNamespace(model="claude-opus-5-6", stop_reason=self.stop_reason, parsed_output=parsed, usage=usage)

    @property
    def sent(self) -> str:
        """Everything that left the service in the last call."""
        last = self.calls[-1]
        return "\n".join(b["text"] for b in last["system"]) + "\n" + last["messages"][0]["content"]


@pytest.fixture(autouse=True)
def no_keys_of_the_developer(monkeypatch):
    """The tests never call a provider and never depend on what is set on this machine."""
    for name in ("ANTHROPIC_API_KEY", "GROQ_API_KEY", "AI_LLM_ENABLED", "AI_LLM_PATIENT_DATA", "AI_LLM_PROVIDER", "AI_MODEL"):
        monkeypatch.delenv(name, raising=False)


@pytest.fixture
def settings() -> Settings:
    return Settings(llm_enabled=False)


@pytest.fixture
def client(settings):
    """The service without a language model."""
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_language_model] = lambda: LanguageModel(settings)
    with TestClient(app, headers={"X-Internal-Token": TOKEN}) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def fake() -> FakeMessages:
    return FakeMessages()


@pytest.fixture
def model_client(fake):
    """The service with a model that says what the test tells it to."""
    on = Settings(llm_enabled=True, llm_patient_data=True, llm_deadline_seconds=1)
    model = LanguageModel(on, SimpleNamespace(beta=SimpleNamespace(messages=fake)))
    app.dependency_overrides[get_settings] = lambda: on
    app.dependency_overrides[get_language_model] = lambda: model
    with TestClient(app, headers={"X-Internal-Token": TOKEN}) as c:
        yield c
    app.dependency_overrides.clear()


def make_pdf(*pages: str, encrypt: str | None = None) -> bytes:
    """A small PDF with a real text layer."""
    from io import BytesIO

    from pypdf import PdfWriter
    from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

    writer = PdfWriter()
    font = writer._add_object(
        DictionaryObject({NameObject("/Type"): NameObject("/Font"), NameObject("/Subtype"): NameObject("/Type1"),
                          NameObject("/BaseFont"): NameObject("/Helvetica"), NameObject("/Encoding"): NameObject("/WinAnsiEncoding")})
    )  # fmt: skip
    for text in pages:
        page = writer.add_blank_page(width=595, height=842)
        lines = ["BT /F1 11 Tf 50 790 Td 14 TL"]
        for line in text.strip().splitlines():
            safe = line.strip().replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
            lines.append(f"({safe}) Tj T*")
        stream = DecodedStreamObject()
        stream.set_data(("\n".join(lines) + "\nET").encode("cp1252"))
        page[NameObject("/Contents")] = writer._add_object(stream)
        page[NameObject("/Resources")] = DictionaryObject({NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})})
    if encrypt:
        writer.encrypt(encrypt)
    out = BytesIO()
    writer.write(out)
    return out.getvalue()
