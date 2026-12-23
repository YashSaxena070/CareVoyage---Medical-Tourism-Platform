"""Reads a document for the case file: type, dates and values as written. Nothing is stored."""

import logging
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel

from app.dependencies import ModelDep, SettingsDep
from app.schemas import ExtractedField, ExtractReply
from app.services import extraction, guardrails, ocr, redaction
from app.services.prompts import DOCUMENT

router = APIRouter()
log = logging.getLogger("carevoyage.ai.documents")


class Entry(BaseModel):
    label: str
    value: str
    kind: Literal["RESULT", "MEDICINE", "FINDING"]


class DocumentReading(BaseModel):
    document_type: Literal[
        "MEDICAL_REPORT", "PRESCRIPTION", "LAB_REPORT", "IMAGING_REPORT", "TREATMENT_RECORD", "DISCHARGE_SUMMARY", "OTHER"
    ]
    type_is_clear: bool
    report_date: str | None
    entries: list[Entry]
    summary: list[str]


@router.post("/v1/documents/extract")
async def extract(file: UploadFile, model: ModelDep, settings: SettingsDep) -> ExtractReply:
    data = await file.read(settings.max_upload_bytes + 1)
    if not data:
        raise HTTPException(status_code=400, detail="The file is empty")
    if len(data) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="The file is too large")
    page = await run_in_threadpool(ocr.read, data, settings.max_pages, settings.ocr_languages)
    if page is None:
        raise HTTPException(status_code=415, detail="Only PDF, JPEG and PNG files can be read")
    result = extraction.by_rules(page)
    if model.enabled and settings.llm_patient_data and len(page.text) >= 40:
        return await _with_model(page, result, model) or result
    return result


async def _with_model(page: Annotated[ocr.Reading, "text only"], rules: ExtractReply, model: ModelDep) -> ExtractReply | None:
    """The file itself never leaves this service. The model sees the text without names, numbers and contact details."""
    clean = redaction.redact(page.text[:40_000])
    log.info("removed before the model call: %s", clean.counts)
    reply = await model.ask(
        task="document",
        instructions=DOCUMENT,
        content=f"<document>\n{clean.text}\n</document>\n\nDescribe this document.",
        output=DocumentReading,
        effort="medium",
    )
    if reply is None:
        return None
    found = reply.value
    # Every value must stand in the document word for word. Anything else is dropped.
    entries = [
        ExtractedField(code=e.kind, label=e.label.strip()[:120], value=e.value.strip()[:300])
        for e in found.entries[:30]
        if e.value.strip() and guardrails.quoted_from(e.value, clean.text) and guardrails.quoted_from(e.label, clean.text)
    ]
    summary = [s.strip() for s in found.summary[:5] if s.strip()]
    if any(
        guardrails.gives_medical_advice(s) or redaction.MARK.search(s) or not guardrails.numbers_supported(s, [clean.text]) for s in summary
    ):
        summary = rules.summary
    kept = [f for f in rules.fields if f.code in {"PATIENT_NAME", "DOCTOR", "ISSUER", "REPORT_DATE"}]
    return ExtractReply(
        detected_type=found.document_type,
        confidence=0.9 if found.type_is_clear else 0.6,
        fields=kept + entries,
        summary=summary,
        warnings=rules.warnings,
        pages=rules.pages,
        engine=reply.engine,
    )
