"""Writes proposals for people to check: a cost explanation and messages for coordinators."""

import re

from fastapi import APIRouter
from pydantic import BaseModel

from app.dependencies import ModelDep, SettingsDep
from app.schemas import DraftCall, ExplainCall, TextReply
from app.services import drafts, explain, guardrails, redaction, texts
from app.services.prompts import COST, DRAFT, language_name

router = APIRouter()

PATIENT, COORDINATOR = "{{patient}}", "{{coordinator}}"


class WrittenText(BaseModel):
    text: str


@router.post("/v1/cost-explainer")
async def explain_cost(call: ExplainCall, model: ModelDep) -> TextReply:
    if model.enabled:
        facts = "\n".join(f'<fact name="{f.label}">{f.value}</fact>' for f in call.facts)
        reply = await model.ask(
            task="cost-explainer",
            instructions=COST,
            content=(
                f"<facts>\n{facts}\n</facts>\nTreatment: {call.treatment}\nHome country: {call.country}\n"
                f"A saving is {'likely' if call.savings_likely else 'not certain, so do not claim one'}.\n\n"
                f"Write the explanation in {language_name(call.language)}."
            ),
            output=WrittenText,
        )
        if reply is not None:
            text = reply.value.text.strip()
            known = [f.value for f in call.facts] + [call.treatment, call.country]
            if text and len(text) <= 1500 and guardrails.numbers_supported(text, known) and not guardrails.gives_medical_advice(text):
                return TextReply(text=text, engine=reply.engine)
    return TextReply(text=explain.cost(call, texts.supported(call.language)))


@router.post("/v1/message-draft")
async def draft_message(call: DraftCall, model: ModelDep, settings: SettingsDep) -> TextReply:
    if model.enabled and settings.llm_patient_data and call.allow_model:
        reply = await _draft_with_model(call, model)
        if reply is not None:
            return reply
    return TextReply(text=drafts.write(call, texts.supported(call.language)))


async def _draft_with_model(call: DraftCall, model: ModelDep) -> TextReply | None:
    facts = "\n".join(f'<fact name="{f.label}">{redaction.redact(f.value).text}</fact>' for f in call.facts)
    note = redaction.redact(call.note).text if call.note else ""
    reply = await model.ask(
        task="message-draft",
        instructions=DRAFT,
        content=(
            f"Purpose: {call.purpose.replace('_', ' ').lower()}\n<facts>\n{facts}\n</facts>\n<note>{note}</note>\n\n"
            f"Write the message in {language_name(call.language)}."
        ),
        output=WrittenText,
    )
    if reply is None:
        return None
    text = reply.value.text.strip()
    placeholders = set(re.findall(r"\{\{.*?\}\}", text))
    known = [f.value for f in call.facts] + ([call.note] if call.note else [])
    if (
        placeholders != {PATIENT, COORDINATOR}
        or len(text) > 2500
        or redaction.MARK.search(text)
        or guardrails.gives_medical_advice(text)
        or not guardrails.numbers_supported(text, known)
    ):
        return None
    return TextReply(text=text, engine=reply.engine)
