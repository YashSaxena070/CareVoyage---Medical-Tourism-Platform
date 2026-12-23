"""Answers questions about the platform from the agency's own FAQs and treatment list."""

from fastapi import APIRouter
from pydantic import BaseModel

from app.dependencies import ModelDep
from app.schemas import AssistantCall, AssistantReply, Link
from app.services import catalogue, guardrails, knowledge, redaction, texts
from app.services.guardrails import Risk
from app.services.prompts import ASSISTANT, language_name

router = APIRouter()

CONSULTATION = "/consultation"
CONTACT = "/contact"


class AssistantOutput(BaseModel):
    answer: str
    sources: list[int]
    needs_person: bool


@router.post("/v1/assistant")
async def answer(call: AssistantCall, model: ModelDep) -> AssistantReply:
    language = texts.supported(call.language)
    question = call.messages[-1].text
    risk = guardrails.risk_of(question)
    if risk is Risk.EMERGENCY:
        return AssistantReply(answer=texts.EMERGENCY[language])
    if risk is Risk.MEDICAL:
        return _ask_a_doctor(language)
    return await _from_model(call, model, language) or _from_rules(call, question, language)


async def _from_model(call: AssistantCall, model: ModelDep, language: str) -> AssistantReply | None:
    if not model.enabled:
        return None
    entries = "\n".join(f'<entry id="{i}" title="{k.title}">{k.text}</entry>' for i, k in enumerate(call.knowledge))
    turns = "\n".join(
        f'<message from="{"visitor" if t.role == "USER" else "assistant"}">{redaction.redact(t.text).text}</message>' for t in call.messages
    )
    reply = await model.ask(
        task="assistant",
        instructions=ASSISTANT,
        context=f"<knowledge>\n{entries}\n</knowledge>",
        content=f"<conversation>\n{turns}\n</conversation>\n\nAnswer the last visitor message in {language_name(call.language)}.",
        output=AssistantOutput,
    )
    if reply is None:
        return None
    text = reply.value.answer.strip()
    known = [k.text for k in call.knowledge] + [k.title for k in call.knowledge] + [t.text for t in call.messages]
    if not text or len(text) > 1800 or guardrails.gives_medical_advice(text) or not guardrails.numbers_supported(text, known):
        return None
    links: dict[str, Link] = {}
    for i in reply.value.sources:
        if 0 <= i < len(call.knowledge) and len(links) < 3:
            entry = call.knowledge[i]
            links.setdefault(entry.link, Link(label=_label(entry.link, entry.title, language), href=entry.link))
    if reply.value.needs_person:
        links.setdefault(CONTACT, Link(label=texts.LINK_CONTACT[language], href=CONTACT))
    return AssistantReply(answer=text, links=list(links.values()), engine=reply.engine)


def _from_rules(call: AssistantCall, question: str, language: str) -> AssistantReply:
    if knowledge.is_small_talk(question):
        return AssistantReply(answer=texts.GREETING[language], links=[Link(label=texts.LINK_FAQ[language], href="/faq")])
    if catalogue.only_symptoms(question):
        return _ask_a_doctor(language)
    faqs = [k for k in call.knowledge if not k.link.startswith("/treatments/")]
    treatments = {k.link.rsplit("/", 1)[-1]: k for k in call.knowledge if k.link.startswith("/treatments/")}
    treatment = knowledge.treatment_entry(question, call.knowledge)
    if treatment and knowledge.asks_about_cost(question):
        slug = treatment.link.rsplit("/", 1)[-1]
        return AssistantReply(
            answer=texts.COST_OF_TREATMENT[language].format(treatment=treatment.title),
            links=[
                Link(label=texts.LINK_COMPARE[language], href=f"/compare?treatment={slug}"),
                Link(label=treatment.title, href=treatment.link),
            ],
        )
    best = treatment if treatment and not knowledge.has_other_topic(question) else knowledge.best(question, faqs)
    if best is None and len(options := catalogue.area_options(question, set(treatments))) > 1:
        found = [treatments[slug] for slug in options]
        return AssistantReply(
            answer=texts.DISCOVERY_SEVERAL[language].format(treatments=", ".join(t.title for t in found)),
            links=[Link(label=t.title, href=t.link) for t in found[:3]],
        )
    best = best or treatment or knowledge.best(question, list(treatments.values()))
    if best is None:
        return AssistantReply(
            answer=texts.UNKNOWN[language],
            links=[Link(label=texts.LINK_FAQ[language], href="/faq"), Link(label=texts.LINK_CONTACT[language], href=CONTACT)],
        )
    intro = texts.ENGLISH_ONLY[language]
    return AssistantReply(answer=f"{intro}{best.text}", links=[Link(label=_label(best.link, best.title, language), href=best.link)])


def _ask_a_doctor(language: str) -> AssistantReply:
    return AssistantReply(answer=texts.MEDICAL[language], links=[Link(label=texts.LINK_CONSULTATION[language], href=CONSULTATION)])


def _label(link: str, title: str, language: str) -> str:
    return texts.LINK_FAQ[language] if link == "/faq" else title
