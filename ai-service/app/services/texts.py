"""Fixed wording in the four languages of the website."""

LANGUAGES = ("en", "fr", "de", "ar")


def supported(code: str) -> str:
    short = code.lower().split("-")[0]
    return short if short in LANGUAGES else "en"


EMERGENCY = {
    "en": "This sounds urgent. Please call your local emergency number or go to the nearest emergency department now. CareVoyage plans treatment abroad and cannot help in an emergency.",
    "fr": "Cela semble urgent. Appelez tout de suite le numéro d'urgence de votre pays ou allez aux urgences les plus proches. CareVoyage organise des soins à l'étranger et ne peut pas aider en cas d'urgence.",
    "de": "Das klingt dringend. Rufen Sie bitte sofort den Notruf in Ihrem Land an oder gehen Sie in die nächste Notaufnahme. CareVoyage plant Behandlungen im Ausland und kann im Notfall nicht helfen.",
    "ar": "يبدو الأمر عاجلاً. يرجى الاتصال فوراً برقم الطوارئ في بلدك أو التوجه إلى أقرب قسم طوارئ. تنظم CareVoyage العلاج في الخارج ولا يمكنها المساعدة في الحالات الطارئة.",
}

MEDICAL = {
    "en": "Only a doctor can answer that, because it depends on your health and your reports. I cannot assess symptoms, test results or medicines. If you send an inquiry, a doctor at a partner hospital can read your reports and talk to you in a video consultation.",
    "fr": "Seul un médecin peut répondre à cette question, car tout dépend de votre santé et de vos comptes rendus. Je ne peux évaluer ni symptômes, ni résultats, ni médicaments. Si vous envoyez une demande, un médecin d'un hôpital partenaire peut lire vos documents et vous parler en consultation vidéo.",
    "de": "Das kann nur eine Ärztin oder ein Arzt beantworten, denn es hängt von Ihrer Gesundheit und Ihren Befunden ab. Ich kann weder Beschwerden noch Werte oder Medikamente beurteilen. Wenn Sie eine Anfrage senden, liest ein Arzt eines Partnerkrankenhauses Ihre Befunde und spricht per Video mit Ihnen.",
    "ar": "لا يستطيع الإجابة عن هذا السؤال إلا طبيب، لأن الأمر يعتمد على حالتك الصحية وتقاريرك. لا يمكنني تقييم الأعراض أو نتائج الفحوصات أو الأدوية. عند إرسال طلب، يمكن لطبيب في أحد المستشفيات الشريكة قراءة تقاريرك والتحدث معك في استشارة مرئية.",
}

UNKNOWN = {
    "en": "I do not have a reliable answer to that. Please ask our team. A coordinator will get back to you, usually within one working day.",
    "fr": "Je n'ai pas de réponse fiable à cette question. Écrivez à notre équipe : un coordinateur vous répondra, en général sous un jour ouvré.",
    "de": "Darauf habe ich keine verlässliche Antwort. Bitte fragen Sie unser Team. Eine Koordinatorin oder ein Koordinator meldet sich, meist innerhalb eines Werktags.",
    "ar": "لا تتوفر لدي إجابة موثوقة عن هذا السؤال. يرجى سؤال فريقنا، وسيتواصل معك أحد المنسقين، عادةً خلال يوم عمل واحد.",
}

GREETING = {
    "en": "Hello. I can answer questions about treatments, costs, visas, travel and how CareVoyage works. What would you like to know?",
    "fr": "Bonjour. Je réponds aux questions sur les traitements, les coûts, les visas, le voyage et le fonctionnement de CareVoyage. Que souhaitez-vous savoir ?",
    "de": "Guten Tag. Ich beantworte Fragen zu Behandlungen, Kosten, Visum, Reise und zur Arbeit von CareVoyage. Was möchten Sie wissen?",
    "ar": "مرحباً. يمكنني الإجابة عن أسئلة حول العلاجات والتكاليف والتأشيرات والسفر وطريقة عمل CareVoyage. ماذا تود أن تعرف؟",
}

ENGLISH_ONLY = {
    "en": "",
    "fr": "Voici ce que dit notre site (en anglais) : ",
    "de": "Das steht dazu auf unserer Website (auf Englisch): ",
    "ar": "إليك ما ورد في موقعنا (بالإنجليزية): ",
}

COST_OF_TREATMENT = {
    "en": "You can compare the cost of {treatment} at home and in India on our comparison page. It shows the treatment, travel, stay and our fee separately and names the source of each figure. These are estimates. You get a quotation after a hospital has read your reports.",
    "fr": "Notre page de comparaison montre le coût dans votre pays et en Inde pour : {treatment}. Le traitement, le voyage, le séjour et nos frais y figurent séparément, avec leur source. Ce sont des estimations. L'hôpital établit un devis après avoir lu vos documents.",
    "de": "Auf unserer Vergleichsseite sehen Sie die Kosten zu Hause und in Indien für: {treatment}. Behandlung, Reise, Unterkunft und unsere Gebühr stehen dort getrennt und mit Quelle. Das sind Schätzungen. Einen Kostenvoranschlag bekommen Sie, sobald ein Krankenhaus Ihre Befunde gelesen hat.",
    "ar": "تعرض صفحة المقارنة التكلفة في بلدك وفي الهند للعلاج التالي: {treatment}. تظهر فيها تكاليف العلاج والسفر والإقامة ورسومنا كلٌّ على حدة مع مصدر كل رقم. هذه تقديرات فقط، ويصدر المستشفى عرض السعر بعد قراءة تقاريرك.",
}

LINK_FAQ = {"en": "Frequently asked questions", "fr": "Questions fréquentes", "de": "Häufige Fragen", "ar": "الأسئلة الشائعة"}
LINK_CONTACT = {"en": "Contact our team", "fr": "Contacter notre équipe", "de": "Unser Team kontaktieren", "ar": "التواصل مع فريقنا"}
LINK_CONSULTATION = {"en": "Request a consultation", "fr": "Demander une consultation", "de": "Beratung anfragen", "ar": "طلب استشارة"}
LINK_COMPARE = {"en": "Compare the cost", "fr": "Comparer les coûts", "de": "Kosten vergleichen", "ar": "مقارنة التكلفة"}

DISCOVERY_BOTH = {
    "en": "These are partner hospitals in {city} that offer {treatment}. A doctor there decides whether the treatment suits you after reading your reports.",
    "fr": "Voici les hôpitaux partenaires à {city} pour : {treatment}. Un médecin sur place décide si le traitement vous convient après avoir lu vos documents.",
    "de": "Das sind Partnerkrankenhäuser in {city} für: {treatment}. Ob die Behandlung für Sie passt, entscheidet dort ein Arzt, nachdem er Ihre Befunde gelesen hat.",
    "ar": "هذه هي المستشفيات الشريكة في {city} التي تقدم: {treatment}. يقرر الطبيب هناك ما إذا كان العلاج مناسباً لك بعد قراءة تقاريرك.",
}
DISCOVERY_TREATMENT = {
    "en": "These partner hospitals offer {treatment}. A doctor there decides whether the treatment suits you after reading your reports.",
    "fr": "Voici les hôpitaux partenaires pour : {treatment}. Un médecin sur place décide si le traitement vous convient après avoir lu vos documents.",
    "de": "Das sind Partnerkrankenhäuser für: {treatment}. Ob die Behandlung für Sie passt, entscheidet dort ein Arzt, nachdem er Ihre Befunde gelesen hat.",
    "ar": "هذه هي المستشفيات الشريكة التي تقدم: {treatment}. يقرر الطبيب هناك ما إذا كان العلاج مناسباً لك بعد قراءة تقاريرك.",
}
DISCOVERY_CITY = {
    "en": "These are our partner hospitals in {city}. Name a treatment to narrow the list.",
    "fr": "Voici nos hôpitaux partenaires à {city}. Précisez un traitement pour réduire la liste.",
    "de": "Das sind unsere Partnerkrankenhäuser in {city}. Nennen Sie eine Behandlung, um die Liste einzugrenzen.",
    "ar": "هذه هي المستشفيات الشريكة لنا في {city}. اذكر اسم العلاج لتضييق القائمة.",
}
DISCOVERY_SEVERAL = {
    "en": "Several treatments on our list match: {treatments}. A doctor decides which one is right. Choose one to see the hospitals, or request a consultation.",
    "fr": "Plusieurs traitements de notre liste correspondent : {treatments}. C'est à un médecin de décider lequel convient. Choisissez-en un pour voir les hôpitaux, ou demandez une consultation.",
    "de": "Mehrere Behandlungen aus unserer Liste passen: {treatments}. Welche die richtige ist, entscheidet ein Arzt. Wählen Sie eine aus, um die Krankenhäuser zu sehen, oder fragen Sie eine Beratung an.",
    "ar": "تتطابق عدة علاجات في قائمتنا: {treatments}. الطبيب هو من يقرر العلاج المناسب. اختر أحدها لعرض المستشفيات، أو اطلب استشارة.",
}
DISCOVERY_SYMPTOMS = {
    "en": "I cannot tell from symptoms which treatment is right. That is for a doctor to decide. Request a consultation and add your reports, so that a hospital can look at them.",
    "fr": "Je ne peux pas dire, à partir de symptômes, quel traitement convient. C'est à un médecin d'en décider. Demandez une consultation et ajoutez vos documents pour qu'un hôpital les examine.",
    "de": "Aus Beschwerden kann ich nicht ableiten, welche Behandlung richtig ist. Das entscheidet ein Arzt. Fragen Sie eine Beratung an und fügen Sie Ihre Befunde hinzu, damit ein Krankenhaus sie ansehen kann.",
    "ar": "لا يمكنني تحديد العلاج المناسب من الأعراض، فهذا قرار الطبيب. اطلب استشارة وأضف تقاريرك ليتمكن المستشفى من الاطلاع عليها.",
}
DISCOVERY_NOTHING = {
    "en": "I did not find a matching treatment or city. Try the name of a treatment, for example hip replacement, or a city such as Chennai.",
    "fr": "Je n'ai trouvé ni traitement ni ville correspondante. Essayez le nom d'un traitement, par exemple prothèse de hanche, ou une ville comme Chennai.",
    "de": "Ich habe keine passende Behandlung oder Stadt gefunden. Versuchen Sie es mit dem Namen einer Behandlung, zum Beispiel Hüftprothese, oder einer Stadt wie Chennai.",
    "ar": "لم أجد علاجاً أو مدينة مطابقة. جرّب اسم علاج، مثل استبدال مفصل الورك، أو مدينة مثل تشيناي.",
}
