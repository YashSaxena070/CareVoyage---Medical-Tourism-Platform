"""Answers questions about the platform from the agency's own FAQs and treatment list."""

from fastapi import APIRouter
from pydantic import BaseModel

from app.dependencies import ModelDep
from app.schemas import AssistantCall, AssistantReply, Link
from app.services import catalogue, guardrails, knowledge, pages, redaction, texts
from app.services.guardrails import Risk
from app.services.prompts import ASSISTANT, language_name

router = APIRouter()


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
    if cost := _about_cost(call, question, language):
        return cost
    return await _from_model(call, model, language) or _from_rules(call, question, language)


def _about_cost(call: AssistantCall, question: str, language: str) -> AssistantReply | None:
    """Not left to a model: only the comparison page knows the figures and their sources."""
    if not knowledge.asks_about_cost(question):
        return None
    treatment = knowledge.treatment_entry(question, call.knowledge)
    page = pages.about(question)
    if treatment is None and page and page.link == pages.COMPARE:
        # "And what does it cost?" continues the conversation
        earlier = [knowledge.treatment_entry(m.text, call.knowledge) for m in call.messages[:-1] if m.role == "USER"]
        treatment = next((t for t in reversed(earlier) if t), None)
        if treatment is None:
            return _show(page, language)
    if treatment is None:
        return None
    slug = treatment.link.rsplit("/", 1)[-1]
    return AssistantReply(
        answer=texts.COST_OF_TREATMENT[language].format(treatment=treatment.title),
        links=[
            Link(label=texts.LINK_COMPARE[language], href=f"{pages.COMPARE}?treatment={slug}"),
            Link(label=treatment.title, href=treatment.link),
        ],
    )


async def _from_model(call: AssistantCall, model: ModelDep, language: str) -> AssistantReply | None:
    if not model.enabled:
        return None
    facts = [*call.knowledge, *pages.KNOWLEDGE]
    entries = "\n".join(f'<entry id="{i}" title="{k.title}">{k.text}</entry>' for i, k in enumerate(facts))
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
    known = [k.text for k in facts] + [k.title for k in facts] + [t.text for t in call.messages]
    if not text or len(text) > 1800 or guardrails.gives_medical_advice(text) or not guardrails.numbers_supported(text, known):
        return None
    links: dict[str, Link] = {}
    for i in reply.value.sources:
        if 0 <= i < len(facts) and len(links) < 3:
            entry = facts[i]
            links.setdefault(entry.link, Link(label=_label(entry.link, entry.title, language), href=entry.link))
    if reply.value.needs_person:
        links.setdefault(pages.CONTACT, Link(label=texts.LINK_CONTACT[language], href=pages.CONTACT))
    return AssistantReply(answer=text, links=list(links.values()), engine=reply.engine)


def _from_rules(call: AssistantCall, question: str, language: str) -> AssistantReply:
    if knowledge.is_small_talk(question):
        return AssistantReply(answer=texts.GREETING[language], links=[Link(label=texts.LINK_FAQ[language], href=pages.FAQ)])
    if page := pages.about(question):
        return _show(page, language)
    if catalogue.only_symptoms(question):
        return _ask_a_doctor(language)
    faqs = [k for k in call.knowledge if not k.link.startswith("/treatments/")]
    treatments = {k.link.rsplit("/", 1)[-1]: k for k in call.knowledge if k.link.startswith("/treatments/")}
    treatment = knowledge.treatment_entry(question, call.knowledge)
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
            links=[Link(label=texts.LINK_FAQ[language], href=pages.FAQ), Link(label=texts.LINK_CONTACT[language], href=pages.CONTACT)],
        )
    # The question comes first, so that a "Yes" is never taken for the answer to something else
    text = f"{best.title}\n{best.text}" if best.link == pages.FAQ else best.text
    return AssistantReply(
        answer=f"{texts.ENGLISH_ONLY[language]}{text}", links=[Link(label=_label(best.link, best.title, language), href=best.link)]
    )


def _show(page: pages.Page, language: str) -> AssistantReply:
    links = [Link(label=page.label[language], href=page.link)]
    if page.link == pages.HOW:
        links.append(Link(label=texts.LINK_CONSULTATION[language], href=pages.CONSULTATION))
    return AssistantReply(answer=page.answer[language], links=links)


def _ask_a_doctor(language: str) -> AssistantReply:
    return AssistantReply(answer=texts.MEDICAL[language], links=[Link(label=texts.LINK_CONSULTATION[language], href=pages.CONSULTATION)])


def _label(link: str, title: str, language: str) -> str:
    return pages.LABELS[link][language] if link in pages.LABELS else title
