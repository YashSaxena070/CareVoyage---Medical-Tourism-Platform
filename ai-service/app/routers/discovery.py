"""Finds the catalogue entry a person names. It never picks a treatment for symptoms."""

from fastapi import APIRouter
from pydantic import BaseModel

from app.dependencies import ModelDep
from app.schemas import DiscoveryCall, DiscoveryReply
from app.services import catalogue, guardrails, redaction, texts
from app.services.guardrails import Risk
from app.services.prompts import DISCOVERY, language_name

router = APIRouter()


class DiscoveryOutput(BaseModel):
    explanation: str
    treatment_slug: str | None
    city: str | None


@router.post("/v1/discovery")
async def discover(call: DiscoveryCall, model: ModelDep) -> DiscoveryReply:
    language = texts.supported(call.language)
    if guardrails.risk_of(call.query) is Risk.EMERGENCY:
        return DiscoveryReply(explanation=texts.EMERGENCY[language])
    return await _from_model(call, model) or catalogue.discover(call, language)


async def _from_model(call: DiscoveryCall, model: ModelDep) -> DiscoveryReply | None:
    if not model.enabled:
        return None
    options = "\n".join(f"{t.slug}: {t.name} ({t.specialty})" for t in call.treatments)
    reply = await model.ask(
        task="discovery",
        instructions=DISCOVERY,
        context=f"<treatments>\n{options}\n</treatments>\n<cities>{', '.join(call.cities)}</cities>",
        content=f"<message>{redaction.redact(call.query).text}</message>\n\nWrite the explanation in {language_name(call.language)}.",
        output=DiscoveryOutput,
    )
    if reply is None:
        return None
    found = reply.value
    slugs = {t.slug for t in call.treatments}
    cities = {c.lower(): c for c in call.cities}
    text = found.explanation.strip()
    invented = (found.treatment_slug and found.treatment_slug not in slugs) or (found.city and found.city.lower() not in cities)
    # A treatment is accepted only if the person named it. Symptoms are for a doctor, whatever the model thinks.
    unnamed = found.treatment_slug and catalogue.only_symptoms(call.query)
    if invented or unnamed or not text or len(text) > 900 or guardrails.gives_medical_advice(text):
        return None
    if not guardrails.numbers_supported(text, [call.query, options]):
        return None
    return DiscoveryReply(
        treatment_slug=found.treatment_slug or None,
        city=cities.get((found.city or "").lower()),
        explanation=text,
        engine=reply.engine,
    )
