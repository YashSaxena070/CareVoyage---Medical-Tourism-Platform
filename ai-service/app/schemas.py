"""The contract with the backend. Field names are camelCase on the wire."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

RULES = "rules"
"""Value of `engine` when no language model was involved."""

Short = Annotated[str, Field(max_length=300)]


class Wire(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="ignore")


class Turn(Wire):
    role: Literal["USER", "ASSISTANT"]
    text: Annotated[str, Field(min_length=1, max_length=4000)]


class Knowledge(Wire):
    title: Short
    text: Annotated[str, Field(max_length=4000)]
    link: Short


class Link(Wire):
    label: str
    href: str


class AssistantCall(Wire):
    messages: Annotated[list[Turn], Field(min_length=1, max_length=20)]
    language: Annotated[str, Field(max_length=8)] = "en"
    knowledge: Annotated[list[Knowledge], Field(max_length=400)] = []


class AssistantReply(Wire):
    answer: str
    links: list[Link] = []
    engine: str = RULES


class TreatmentOption(Wire):
    slug: Short
    name: Short
    specialty: Short


class DiscoveryCall(Wire):
    query: Annotated[str, Field(min_length=1, max_length=1000)]
    language: Annotated[str, Field(max_length=8)] = "en"
    treatments: Annotated[list[TreatmentOption], Field(max_length=400)]
    cities: Annotated[list[Short], Field(max_length=200)]


class DiscoveryReply(Wire):
    treatment_slug: str | None = None
    city: str | None = None
    explanation: str
    engine: str = RULES


class Fact(Wire):
    label: Short
    value: Annotated[str, Field(max_length=1000)]


class ExplainCall(Wire):
    language: Annotated[str, Field(max_length=8)] = "en"
    treatment: Short
    country: Short
    savings_likely: bool
    facts: Annotated[list[Fact], Field(max_length=40)]


class DraftCall(Wire):
    purpose: Literal[
        "DOCUMENTS_MISSING", "INQUIRY_UPDATE", "CONSULTATION", "QUOTATION", "TRAVEL_PLAN", "PAYMENT_REMINDER", "FOLLOW_UP", "GENERAL"
    ]
    language: Annotated[str, Field(max_length=8)] = "en"
    facts: Annotated[list[Fact], Field(max_length=40)] = []
    note: Annotated[str, Field(max_length=2000)] | None = None
    # True only when the patient agreed to automated processing
    allow_model: bool = False


class TextReply(Wire):
    text: str
    engine: str = RULES


class ExtractedField(Wire):
    code: str
    label: str
    value: str


class ExtractReply(Wire):
    detected_type: str
    confidence: float
    fields: list[ExtractedField] = []
    summary: list[str] = []
    warnings: list[str] = []
    pages: int | None = None
    engine: str = RULES


class Health(Wire):
    status: str
    model: str | None
    ocr: bool
