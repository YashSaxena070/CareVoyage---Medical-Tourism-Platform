"""Explains a cost comparison in full sentences. All amounts are copied from the comparison engine."""

from app.schemas import ExplainCall

HOME = {
    "en": "{treatment} usually costs {home} at home ({country}).",
    "fr": "Dans votre pays ({country}), ce traitement coûte en général {home} : {treatment}.",
    "de": "In Ihrem Land ({country}) kostet diese Behandlung üblicherweise {home}: {treatment}.",
    "ar": "تبلغ التكلفة المعتادة لهذا العلاج في بلدك ({country}) {home}: {treatment}.",
}
NO_HOME = {
    "en": "We do not have a reliable home benchmark for this treatment yet ({treatment}, {country}).",
    "fr": "Nous n'avons pas encore de référence fiable pour ce traitement dans votre pays ({country}) : {treatment}.",
    "de": "Für diese Behandlung haben wir in Ihrem Land ({country}) noch keinen verlässlichen Vergleichswert: {treatment}.",
    "ar": "لا يتوفر لدينا بعد مرجع موثوق لتكلفة هذا العلاج في بلدك ({country}): {treatment}.",
}
INDIA = {
    "en": "In India the treatment itself is estimated at {treatment_in_india}. Together with travel, visa, stay and our service fee, the whole journey comes to {total_in_india}.",
    "fr": "En Inde, le traitement seul est estimé à {treatment_in_india}. Avec le voyage, le visa, le séjour et nos frais de service, l'ensemble revient à {total_in_india}.",
    "de": "In Indien wird die Behandlung selbst auf {treatment_in_india} geschätzt. Mit Reise, Visum, Unterkunft und unserer Servicegebühr kommt die gesamte Reise auf {total_in_india}.",
    "ar": "في الهند تُقدَّر تكلفة العلاج وحده بـ {treatment_in_india}. ومع السفر والتأشيرة والإقامة ورسوم خدمتنا تصل التكلفة الإجمالية إلى {total_in_india}.",
}
INDIA_WITHOUT_TRAVEL = {
    "en": "In India the treatment itself is estimated at {treatment_in_india}. With our service fee it comes to {treatment_and_fee_without_travel}. "
    "Flights, visa and accommodation are not included, because we do not have figures for your country yet.",
    "fr": "En Inde, le traitement seul est estimé à {treatment_in_india}. Avec nos frais de service, il revient à {treatment_and_fee_without_travel}. "
    "Les vols, le visa et l'hébergement ne sont pas compris, car nous n'avons pas encore de chiffres pour votre pays.",
    "de": "In Indien wird die Behandlung selbst auf {treatment_in_india} geschätzt. Mit unserer Servicegebühr sind es {treatment_and_fee_without_travel}. "
    "Flug, Visum und Unterkunft sind nicht enthalten, weil wir für Ihr Land noch keine Zahlen haben.",
    "ar": "في الهند تُقدَّر تكلفة العلاج وحده بـ {treatment_in_india}. ومع رسوم خدمتنا تصل إلى {treatment_and_fee_without_travel}. "
    "ولا يشمل ذلك الرحلات والتأشيرة والإقامة، لأن الأرقام الخاصة ببلدك لا تتوفر لدينا بعد.",
}
SAVING = {
    "en": "The typical difference to the cost at home is {typical_saving}.",
    "fr": "L'écart habituel par rapport au coût dans votre pays est de {typical_saving}.",
    "de": "Der typische Unterschied zu den Kosten zu Hause beträgt {typical_saving}.",
    "ar": "الفرق المعتاد مقارنةً بالتكلفة في بلدك هو {typical_saving}.",
}
NO_SAVING = {
    "en": "The total is not clearly lower than at home, so the price alone is not a reason to travel for this treatment.",
    "fr": "Le total n'est pas nettement inférieur au coût dans votre pays. Le prix seul n'est donc pas une raison de voyager pour ce traitement.",
    "de": "Die Gesamtkosten liegen nicht klar unter den Kosten zu Hause. Der Preis allein ist hier also kein Grund für die Reise.",
    "ar": "التكلفة الإجمالية ليست أقل بوضوح من التكلفة في بلدك، لذلك لا يكفي السعر وحده سبباً للسفر من أجل هذا العلاج.",
}
BASIS = {
    "en": "The estimate covers {travellers} travelling and a stay of {stay_days} days.",
    "fr": "L'estimation porte sur {travellers} et un séjour de {stay_days} jours.",
    "de": "Die Schätzung gilt für {travellers} und einen Aufenthalt von {stay_days} Tagen.",
    "ar": "يشمل التقدير {travellers} وإقامة من {stay_days} يوماً.",
}
TRAVELLERS = {
    "en": ("one person", "{n} people"),
    "fr": ("une personne", "{n} personnes"),
    "de": ("eine Person", "{n} Personen"),
    "ar": ("مسافراً واحداً", "عدد المسافرين {n}"),
}
RANGE = {"en": " to ", "fr": " à ", "de": " bis ", "ar": " إلى "}
SOURCE = {
    "en": "The figure for your country comes from: {home_source}.",
    "fr": "Le chiffre pour votre pays provient de : {home_source}.",
    "de": "Der Wert für Ihr Land stammt aus: {home_source}.",
    "ar": "مصدر الرقم الخاص ببلدك: {home_source}.",
}
END = {
    "en": "These are estimates from benchmarks, not a quotation. A hospital names its price after a doctor has read your reports.",
    "fr": "Ce sont des estimations issues de références, pas un devis. L'hôpital indique son prix après la lecture de vos documents par un médecin.",
    "de": "Das sind Schätzungen aus Vergleichswerten, kein Kostenvoranschlag. Das Krankenhaus nennt seinen Preis, nachdem ein Arzt Ihre Befunde gelesen hat.",
    "ar": "هذه تقديرات مبنية على مراجع وليست عرض سعر. يحدد المستشفى سعره بعد أن يقرأ الطبيب تقاريرك.",
}


def cost(call: ExplainCall, language: str) -> str:
    facts = {f.label: f.value.replace(" to ", RANGE[language]) if f.label != "home_source" else f.value for f in call.facts}
    values = {**facts, "treatment": call.treatment, "country": call.country}
    has_home = bool(facts.get("home")) and facts["home"] != "not available"
    sentences = [(HOME if has_home else NO_HOME)[language]]
    complete = "total_in_india" in facts
    if "treatment_in_india" in facts and complete:
        sentences.append(INDIA[language])
    elif "treatment_in_india" in facts and "treatment_and_fee_without_travel" in facts:
        sentences.append(INDIA_WITHOUT_TRAVEL[language])
    # Only a complete total can be compared with the price at home
    if has_home and complete:
        sentences.append((SAVING if call.savings_likely and "typical_saving" in facts else NO_SAVING)[language])
    if complete and "travellers" in facts and "stay_days" in facts:
        one, many = TRAVELLERS[language]
        values["travellers"] = one if facts["travellers"] == "1" else many.format(n=facts["travellers"])
        sentences.append(BASIS[language])
    if has_home and "home_source" in facts:
        sentences.append(SOURCE[language])
    sentences.append(END[language])
    return " ".join(sentences).format_map(values)
