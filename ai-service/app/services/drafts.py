"""Message proposals for coordinators. A sentence is used only when all of its facts are known."""

import re

from app.schemas import DraftCall

FRAME = {
    "en": ("Hello {{patient}},", "If you have any questions, just reply to this message.", "Kind regards,\n{{coordinator}}"),
    "fr": ("Bonjour {{patient}},", "Si vous avez des questions, répondez simplement à ce message.", "Cordialement,\n{{coordinator}}"),
    "de": ("Guten Tag {{patient}},", "Bei Fragen antworten Sie einfach auf diese Nachricht.", "Freundliche Grüße\n{{coordinator}}"),
    "ar": ("مرحباً {{patient}}،", "إذا كان لديك أي سؤال، يمكنك الرد على هذه الرسالة.", "مع أطيب التحيات،\n{{coordinator}}"),
}

# A sentence that starts with "!name " is used only when that fact is missing.
BODIES: dict[str, dict[str, tuple[str, ...]]] = {
    "DOCUMENTS_MISSING": {
        "en": (
            "To move your request forward, the hospital still needs these documents:\n{documents}\n\nYou can upload them in your dashboard under Documents. Photos are fine if every page is complete and easy to read.",
            "!documents Thank you for your documents. Nothing is missing at the moment.",
        ),
        "fr": (
            "Pour faire avancer votre demande, l'hôpital a encore besoin de ces documents :\n{documents}\n\nVous pouvez les ajouter dans votre espace personnel, rubrique Documents. Des photos conviennent si chaque page est complète et bien lisible.",
            "!documents Merci pour vos documents. Il ne manque rien pour le moment.",
        ),
        "de": (
            "damit es mit Ihrer Anfrage weitergeht, braucht das Krankenhaus noch diese Unterlagen:\n{documents}\n\nSie können sie in Ihrem Bereich unter Dokumente hochladen. Fotos reichen aus, wenn jede Seite vollständig und gut lesbar ist.",
            "!documents vielen Dank für Ihre Unterlagen. Im Moment fehlt nichts.",
        ),
        "ar": (
            "لمتابعة طلبك، ما زال المستشفى يحتاج إلى هذه المستندات:\n{documents}\n\nيمكنك رفعها في حسابك ضمن قسم المستندات. الصور مقبولة إذا كانت كل صفحة كاملة وواضحة.",
            "!documents شكراً على مستنداتك. لا ينقصنا أي مستند في الوقت الحالي.",
        ),
    },
    "INQUIRY_UPDATE": {
        "en": (
            "Here is a short update on your request {reference} for {treatment}.",
            "!reference Here is a short update on your request.",
            "Current status: {status}.",
            "I will contact you as soon as there is news.",
        ),
        "fr": (
            "Voici un point rapide sur votre demande {reference} ({treatment}).",
            "!reference Voici un point rapide sur votre demande.",
            "Statut actuel : {status}.",
            "Je vous recontacte dès qu'il y a du nouveau.",
        ),
        "de": (
            "hier ist ein kurzer Stand zu Ihrer Anfrage {reference} ({treatment}).",
            "!reference hier ist ein kurzer Stand zu Ihrer Anfrage.",
            "Aktueller Status: {status}.",
            "Ich melde mich, sobald es etwas Neues gibt.",
        ),
        "ar": (
            "إليك آخر المستجدات بشأن طلبك {reference} ({treatment}).",
            "!reference إليك آخر المستجدات بشأن طلبك.",
            "الحالة الحالية: {status}.",
            "سأتواصل معك فور وصول أي جديد.",
        ),
    },
    "CONSULTATION": {
        "en": (
            "Your video consultation with {doctor}, {hospital}, takes place on {time}, your local time.",
            "!time Times for your video consultation with {doctor}, {hospital}, are waiting for you. Please choose one in your dashboard under Consultations.",
            "!doctor I will contact you as soon as times for your video consultation are available.",
            "The link appears in your dashboard shortly before the start.",
            "Please keep your reports and a list of your medicines at hand.",
        ),
        "fr": (
            "Votre consultation vidéo avec {doctor}, {hospital}, aura lieu le {time}, heure de chez vous.",
            "!time Des créneaux pour votre consultation vidéo avec {doctor}, {hospital}, vous attendent. Choisissez-en un dans votre espace personnel, rubrique Consultations.",
            "!doctor Je vous écris dès que des créneaux pour votre consultation vidéo sont disponibles.",
            "Le lien apparaît dans votre espace personnel peu avant le début.",
            "Gardez vos comptes rendus et la liste de vos médicaments à portée de main.",
        ),
        "de": (
            "Ihr Videogespräch mit {doctor}, {hospital}, findet am {time} statt (Ihre Ortszeit).",
            "!time für Ihr Videogespräch mit {doctor}, {hospital}, stehen Termine bereit. Bitte wählen Sie einen in Ihrem Bereich unter Termine aus.",
            "!doctor ich melde mich, sobald es Termine für Ihr Videogespräch gibt.",
            "Der Link erscheint kurz vor Beginn in Ihrem Bereich.",
            "Bitte halten Sie Ihre Befunde und eine Liste Ihrer Medikamente bereit.",
        ),
        "ar": (
            "موعد استشارتك المرئية مع {doctor}، {hospital}، هو {time} بتوقيتك المحلي.",
            "!time تتوفر مواعيد لاستشارتك المرئية مع {doctor}، {hospital}. يرجى اختيار الموعد المناسب في حسابك ضمن قسم الاستشارات.",
            "!doctor سأتواصل معك فور توفر مواعيد لاستشارتك المرئية.",
            "يظهر الرابط في حسابك قبل الموعد بقليل.",
            "يرجى تجهيز تقاريرك وقائمة أدويتك.",
        ),
    },
    "QUOTATION": {
        "en": (
            "Your quotation {reference} from {hospital} is ready.",
            "!reference The hospital is preparing your quotation. I will write to you when it is ready.",
            "It is valid until {valid_until}.",
            "You can read every item in your dashboard under Quotations and download it as a PDF. Take your time. I am happy to go through it with you on the phone.",
        ),
        "fr": (
            "Votre devis {reference} de {hospital} est prêt.",
            "!reference L'hôpital prépare votre devis. Je vous écris dès qu'il est prêt.",
            "Il est valable jusqu'au {valid_until}.",
            "Vous pouvez lire chaque poste dans votre espace personnel, rubrique Devis, et le télécharger en PDF. Prenez votre temps. Je peux aussi le parcourir avec vous par téléphone.",
        ),
        "de": (
            "Ihr Kostenvoranschlag {reference} von {hospital} ist fertig.",
            "!reference das Krankenhaus erstellt gerade Ihren Kostenvoranschlag. Ich schreibe Ihnen, sobald er fertig ist.",
            "Er gilt bis zum {valid_until}.",
            "In Ihrem Bereich können Sie unter Angebote jeden Posten lesen und das Dokument als PDF herunterladen. Nehmen Sie sich Zeit. Gern gehe ich es auch am Telefon mit Ihnen durch.",
        ),
        "ar": (
            "عرض السعر {reference} من {hospital} جاهز.",
            "!reference يعمل المستشفى على إعداد عرض السعر الخاص بك. سأكتب إليك عندما يصبح جاهزاً.",
            "العرض ساري حتى {valid_until}.",
            "يمكنك قراءة كل بند في حسابك ضمن قسم عروض الأسعار وتنزيله بصيغة PDF. لا داعي للاستعجال، ويسعدني أن نراجعه معاً عبر الهاتف.",
        ),
    },
    "TRAVEL_PLAN": {
        "en": (
            "Here is your travel plan for {city}.",
            "!city Here is your travel plan.",
            "Arrival: {arrival}.",
            "Departure: {departure}.",
            "You can see flights, stay and transfers in your dashboard under Travel. Please check the dates and tell me if something needs to change.",
        ),
        "fr": (
            "Voici votre plan de voyage pour {city}.",
            "!city Voici votre plan de voyage.",
            "Arrivée : {arrival}.",
            "Départ : {departure}.",
            "Les vols, l'hébergement et les transferts figurent dans votre espace personnel, rubrique Voyage. Vérifiez les dates et dites-moi s'il faut changer quelque chose.",
        ),
        "de": (
            "hier ist Ihr Reiseplan für {city}.",
            "!city hier ist Ihr Reiseplan.",
            "Ankunft: {arrival}.",
            "Abreise: {departure}.",
            "Flüge, Unterkunft und Fahrten stehen in Ihrem Bereich unter Reise. Bitte prüfen Sie die Daten und sagen Sie mir, wenn sich etwas ändern soll.",
        ),
        "ar": (
            "هذه خطة سفرك إلى {city}.",
            "!city هذه خطة سفرك.",
            "الوصول: {arrival}.",
            "المغادرة: {departure}.",
            "تفاصيل الرحلات والإقامة والتنقلات موجودة في حسابك ضمن قسم السفر. يرجى مراجعة التواريخ وإبلاغي إذا لزم أي تغيير.",
        ),
    },
    "PAYMENT_REMINDER": {
        "en": (
            "This is a friendly reminder about invoice {invoice}.",
            "!invoice This is a friendly note about your invoices. Nothing is due at the moment.",
            "The open amount is {amount}, due on {due}.",
            "You find your invoices in your dashboard under Invoices. If you have already paid, please ignore this message.",
        ),
        "fr": (
            "Petit rappel concernant la facture {invoice}.",
            "!invoice Petit point sur vos factures : rien n'est à régler pour le moment.",
            "Le montant restant est de {amount}, à régler avant le {due}.",
            "Vos factures se trouvent dans votre espace personnel, rubrique Factures. Si vous avez déjà payé, ne tenez pas compte de ce message.",
        ),
        "de": (
            "ich möchte Sie freundlich an die Rechnung {invoice} erinnern.",
            "!invoice kurz zu Ihren Rechnungen: Im Moment ist nichts offen.",
            "Offen sind {amount}, fällig am {due}.",
            "Ihre Rechnungen finden Sie in Ihrem Bereich unter Rechnungen. Falls Sie schon bezahlt haben, ist diese Nachricht gegenstandslos.",
        ),
        "ar": (
            "هذا تذكير ودّي بشأن الفاتورة {invoice}.",
            "!invoice بخصوص فواتيرك: لا توجد مبالغ مستحقة في الوقت الحالي.",
            "المبلغ المتبقي {amount} ويستحق في {due}.",
            "تجد فواتيرك في حسابك ضمن قسم الفواتير. إذا تم الدفع بالفعل، يرجى تجاهل هذه الرسالة.",
        ),
    },
    "FOLLOW_UP": {
        "en": (
            'Your follow-up "{follow_up}" is planned for {due}.',
            "!follow_up I would like to hear how your recovery is going.",
            "Please answer the questions in your dashboard under Follow-ups. The medical team reads your answers.",
            "If you feel unwell or something worries you, contact a doctor near you straight away.",
        ),
        "fr": (
            "Votre suivi « {follow_up} » est prévu pour le {due}.",
            "!follow_up J'aimerais savoir comment se passe votre convalescence.",
            "Merci de répondre aux questions dans votre espace personnel, rubrique Suivi. L'équipe médicale lit vos réponses.",
            "Si vous vous sentez mal ou si quelque chose vous inquiète, consultez tout de suite un médecin près de chez vous.",
        ),
        "de": (
            "Ihre Nachsorge „{follow_up}“ ist für den {due} geplant.",
            "!follow_up ich möchte gern wissen, wie Ihre Genesung verläuft.",
            "Bitte beantworten Sie die Fragen in Ihrem Bereich unter Nachsorge. Das medizinische Team liest Ihre Antworten.",
            "Wenn es Ihnen schlecht geht oder Sie etwas beunruhigt, wenden Sie sich bitte sofort an eine Praxis oder Klinik in Ihrer Nähe.",
        ),
        "ar": (
            "موعد المتابعة «{follow_up}» هو {due}.",
            "!follow_up أود الاطمئنان على سير تعافيك.",
            "يرجى الإجابة عن الأسئلة في حسابك ضمن قسم المتابعة. سيطّلع الفريق الطبي على إجاباتك.",
            "إذا شعرت بتعب أو كان هناك ما يقلقك، يرجى مراجعة أقرب طبيب فوراً.",
        ),
    },
    "GENERAL": {
        "en": ("!note I wanted to ask how you are doing and whether you need anything from us.",),
        "fr": ("!note Je voulais prendre de vos nouvelles et savoir si vous avez besoin de quelque chose.",),
        "de": ("!note ich wollte mich erkundigen, wie es Ihnen geht und ob Sie etwas von uns brauchen.",),
        "ar": ("!note أردت الاطمئنان عليك ومعرفة ما إذا كنت تحتاج إلى أي شيء.",),
    },
}


# The backend sends the name of the status in English
STATUS: dict[str, dict[str, str]] = {
    "submitted": {"en": "received", "fr": "demande reçue", "de": "eingegangen", "ar": "تم استلام الطلب"},
    "documents required": {
        "en": "more documents needed",
        "fr": "documents à compléter",
        "de": "Unterlagen fehlen noch",
        "ar": "بانتظار استكمال المستندات",
    },
    "awaiting consent": {
        "en": "waiting for your consent to share your records",
        "fr": "en attente de votre accord pour partager vos documents",
        "de": "wartet auf Ihre Zustimmung zur Weitergabe Ihrer Unterlagen",
        "ar": "بانتظار موافقتك على مشاركة مستنداتك",
    },
    "ready to forward": {
        "en": "ready to be sent to the hospital",
        "fr": "prête à être transmise à l'hôpital",
        "de": "bereit zur Weiterleitung an das Krankenhaus",
        "ar": "جاهز للإرسال إلى المستشفى",
    },
    "with hospital": {
        "en": "being reviewed by the hospital",
        "fr": "en cours d'examen par l'hôpital",
        "de": "wird vom Krankenhaus geprüft",
        "ar": "قيد المراجعة لدى المستشفى",
    },
    "consultation": {"en": "consultation stage", "fr": "étape de la consultation", "de": "Beratungsgespräch", "ar": "مرحلة الاستشارة"},
    "quoted": {"en": "quotation received", "fr": "devis reçu", "de": "Kostenvoranschlag liegt vor", "ar": "تم استلام عرض السعر"},
    "accepted": {"en": "quotation accepted", "fr": "devis accepté", "de": "Kostenvoranschlag angenommen", "ar": "تم قبول عرض السعر"},
    "in treatment": {"en": "in treatment", "fr": "traitement en cours", "de": "in Behandlung", "ar": "قيد العلاج"},
    "completed": {"en": "completed", "fr": "terminée", "de": "abgeschlossen", "ar": "مكتمل"},
    "closed": {"en": "closed", "fr": "clôturée", "de": "geschlossen", "ar": "مغلق"},
    "cancelled": {"en": "cancelled", "fr": "annulée", "de": "storniert", "ar": "ملغى"},
}


def write(call: DraftCall, language: str) -> str:
    greeting, questions, closing = FRAME[language]
    facts = {f.label: f.value.strip() for f in call.facts if f.label != "document" and f.value.strip()}
    if status := STATUS.get(facts.get("status", "").lower()):
        facts["status"] = status[language]
    documents = [f.value.strip() for f in call.facts if f.label == "document" and f.value.strip()]
    if documents:
        facts["documents"] = "\n".join(f"• {d}" for d in documents)
    known = {**facts, **({"note": call.note} if call.note else {})}
    body = " ".join(s for s in (_sentence(raw, known) for raw in BODIES[call.purpose][language]) if s)
    # The note of the coordinator is their own wording and stays as it is
    paragraphs = [greeting, body, (call.note or "").strip(), questions, closing]
    return "\n\n".join(p for p in paragraphs if p)


def _sentence(raw: str, facts: dict[str, str]) -> str | None:
    if raw.startswith("!"):
        name, raw = raw[1:].split(" ", 1)
        if name in facts:
            return None
    needed = re.findall(r"\{(\w+)\}", raw)
    return raw.format_map(facts) if all(n in facts for n in needed) else None
