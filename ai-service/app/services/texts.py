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
    "en": "I do not have a reliable answer to that. Please ask our team. A coordinator will get back to you.",
    "fr": "Je n'ai pas de réponse fiable à cette question. Écrivez à notre équipe : un coordinateur vous répondra.",
    "de": "Darauf habe ich keine verlässliche Antwort. Bitte fragen Sie unser Team. Eine Koordinatorin oder ein Koordinator meldet sich.",
    "ar": "لا تتوفر لدي إجابة موثوقة عن هذا السؤال. يرجى سؤال فريقنا، وسيتواصل معك أحد المنسقين.",
}

GREETING = {
    "en": "Hello. I can answer questions about treatments, costs, visas, travel and how CareVoyage works. What would you like to know?",
    "fr": "Bonjour. Je réponds aux questions sur les traitements, les coûts, les visas, le voyage et le fonctionnement de CareVoyage. Que souhaitez-vous savoir ?",
    "de": "Guten Tag. Ich beantworte Fragen zu Behandlungen, Kosten, Visum, Reise und zur Arbeit von CareVoyage. Was möchten Sie wissen?",
    "ar": "مرحباً. يمكنني الإجابة عن أسئلة حول العلاجات والتكاليف والتأشيرات والسفر وطريقة عمل CareVoyage. ماذا تود أن تعرف؟",
}

HOW_IT_WORKS = {
    "en": "CareVoyage is an agency that plans treatment in India with you. You tell us which treatment you need and add your reports. Once you agree, partner hospitals read them, and a doctor talks to you by video. You receive written quotations, compare them and decide. Then your coordinator plans the visa, flights, a place near the hospital and a driver. After your return your doctor keeps asking how you are.",
    "fr": "CareVoyage est une agence qui organise avec vous un traitement en Inde. Vous indiquez le traitement souhaité et ajoutez vos comptes rendus. Avec votre accord, des hôpitaux partenaires les lisent et un médecin vous parle par vidéo. Vous recevez des devis écrits, vous les comparez et vous décidez. Votre coordinateur organise ensuite le visa, les vols, un logement près de l'hôpital et un chauffeur. Après votre retour, votre médecin continue de prendre de vos nouvelles.",
    "de": "CareVoyage ist eine Agentur, die mit Ihnen eine Behandlung in Indien plant. Sie sagen uns, welche Behandlung Sie brauchen, und fügen Ihre Befunde hinzu. Mit Ihrer Zustimmung lesen Partnerkrankenhäuser sie, und Sie sprechen per Video mit einer Ärztin oder einem Arzt. Sie bekommen schriftliche Angebote, vergleichen sie und entscheiden. Danach plant Ihre Koordination Visum, Flüge, Unterkunft nahe am Krankenhaus und Fahrer. Nach der Heimkehr fragen Ihre Ärzte weiter nach, wie es Ihnen geht.",
    "ar": "CareVoyage وكالة تخطط معك للعلاج في الهند. تخبرنا بالعلاج الذي تحتاج إليه وتضيف تقاريرك. بعد موافقتك تطّلع عليها المستشفيات الشريكة، ويتحدث معك طبيب بالفيديو. ثم تتلقى عروض أسعار مكتوبة، فتقارن بينها وتقرر. بعد ذلك يرتب منسقك التأشيرة والرحلات والسكن قرب المستشفى والسائق. وبعد عودتك يواصل طبيبك السؤال عن حالك.",
}

ENGLISH_ONLY = {
    "en": "",
    "fr": "Voici ce que dit notre site (en anglais) : ",
    "de": "Das steht dazu auf unserer Website (auf Englisch): ",
    "ar": "إليك ما ورد في موقعنا (بالإنجليزية): ",
}

TREATMENTS = {
    "en": "You find all treatments on one page, sorted by specialty. Each one shows how it usually goes, how long people stay and an indicative price range. If yours is not there, ask us.",
    "fr": "Tous les traitements figurent sur une page, classés par spécialité. Chacun indique le déroulement habituel, la durée du séjour et une fourchette de prix indicative. Si le vôtre n'y est pas, écrivez-nous.",
    "de": "Alle Behandlungen stehen auf einer Seite, nach Fachgebiet geordnet. Zu jeder sehen Sie den üblichen Ablauf, die Dauer des Aufenthalts und eine unverbindliche Preisspanne. Fehlt Ihre Behandlung, fragen Sie uns.",
    "ar": "تجد جميع العلاجات في صفحة واحدة مرتبة حسب التخصص. ويعرض كل علاج خطواته المعتادة ومدة الإقامة ونطاق سعر تقريبي. إن لم تجد علاجك، فاسألنا.",
}

HOSPITALS = {
    "en": "The hospital page shows our partner hospitals in India with their city, specialties, certificates and doctors. A hospital appears as verified only after our team has checked its profile and credentials.",
    "fr": "La page des hôpitaux présente nos partenaires en Inde : ville, spécialités, certificats et médecins. Un hôpital n'est indiqué comme vérifié qu'une fois son profil et ses justificatifs contrôlés par notre équipe.",
    "de": "Auf der Seite der Krankenhäuser stehen unsere Partner in Indien mit Stadt, Fachgebieten, Zertifikaten und Ärzten. Als geprüft gilt ein Krankenhaus erst, wenn unser Team sein Profil und seine Nachweise kontrolliert hat.",
    "ar": "تعرض صفحة المستشفيات شركاءنا في الهند مع المدينة والتخصصات والشهادات والأطباء. ولا يظهر المستشفى على أنه موثَّق إلا بعد أن يراجع فريقنا ملفه ومستنداته.",
}

DOCTORS = {
    "en": "The doctor page shows specialists at our partner hospitals with their training, experience and languages. You can speak to a doctor by video before you travel.",
    "fr": "La page des médecins présente les spécialistes de nos hôpitaux partenaires, avec leur formation, leur expérience et leurs langues. Vous pouvez parler à un médecin par vidéo avant de partir.",
    "de": "Auf der Ärzteseite finden Sie Fachärztinnen und Fachärzte unserer Partnerkrankenhäuser mit Ausbildung, Erfahrung und Sprachen. Vor der Reise können Sie per Video mit ihnen sprechen.",
    "ar": "تعرض صفحة الأطباء المتخصصين في مستشفياتنا الشريكة مع تدريبهم وخبرتهم ولغاتهم. ويمكنك التحدث مع طبيب بالفيديو قبل السفر.",
}

CONSULTATION = {
    "en": "Request a consultation on our website and tell us briefly what you are looking for. A coordinator explains the next steps and which documents are useful. Please do not send medical reports with this form. You can upload them safely once you have an account.",
    "fr": "Demandez une consultation sur notre site et dites-nous brièvement ce que vous cherchez. Un coordinateur vous explique la suite et les documents utiles. N'envoyez pas de documents médicaux par ce formulaire : vous pourrez les déposer en toute sécurité une fois votre compte créé.",
    "de": "Fragen Sie auf unserer Website eine Beratung an und schreiben Sie kurz, was Sie suchen. Eine Koordinatorin oder ein Koordinator erklärt die nächsten Schritte und welche Unterlagen helfen. Schicken Sie Befunde bitte nicht über dieses Formular. Mit einem Konto können Sie sie sicher hochladen.",
    "ar": "اطلب استشارة على موقعنا واكتب باختصار ما تبحث عنه. سيشرح لك أحد المنسقين الخطوات التالية والوثائق المفيدة. لا ترسل التقارير الطبية عبر هذا النموذج، إذ يمكنك رفعها بأمان بعد إنشاء حساب.",
}

CONTACT = {
    "en": "You can write to us on the contact page, where you also find our email address and phone number. A coordinator gets back to you.",
    "fr": "Écrivez-nous depuis la page de contact, où figurent aussi notre adresse e-mail et notre numéro de téléphone. Un coordinateur vous répond.",
    "de": "Schreiben Sie uns über die Kontaktseite. Dort stehen auch unsere E-Mail-Adresse und Telefonnummer. Eine Koordinatorin oder ein Koordinator meldet sich.",
    "ar": "يمكنك مراسلتنا من صفحة الاتصال، وفيها أيضًا عنوان بريدنا الإلكتروني ورقم هاتفنا. وسيتواصل معك أحد المنسقين.",
}

ACCOUNT = {
    "en": "Create your account with your email address and a password. We send you a code to confirm the address. Then you describe the treatment you need and add your reports.",
    "fr": "Créez votre compte avec votre adresse e-mail et un mot de passe. Nous vous envoyons un code pour confirmer l'adresse. Vous décrivez ensuite le traitement souhaité et ajoutez vos comptes rendus.",
    "de": "Legen Sie Ihr Konto mit Ihrer E-Mail-Adresse und einem Passwort an. Wir schicken Ihnen einen Code, der die Adresse bestätigt. Danach beschreiben Sie die gewünschte Behandlung und fügen Ihre Befunde hinzu.",
    "ar": "أنشئ حسابك ببريدك الإلكتروني وكلمة مرور. نرسل إليك رمزًا لتأكيد البريد. بعد ذلك تصف العلاج الذي تحتاج إليه وتضيف تقاريرك.",
}

SIGN_IN = {
    "en": 'Sign in with the email address and password of your account. If you no longer know the password, choose "Forgot your password?" on the same page and we send you a code.',
    "fr": "Connectez-vous avec l'adresse e-mail et le mot de passe de votre compte. Si vous ne connaissez plus le mot de passe, choisissez « Mot de passe oublié ? » sur la même page : nous vous envoyons un code.",
    "de": "Melden Sie sich mit der E-Mail-Adresse und dem Passwort Ihres Kontos an. Wenn Sie das Passwort nicht mehr wissen, wählen Sie auf derselben Seite „Passwort vergessen?“. Wir schicken Ihnen dann einen Code.",
    "ar": "سجّل الدخول بالبريد الإلكتروني وكلمة المرور الخاصين بحسابك. وإذا نسيت كلمة المرور، فاختر «هل نسيت كلمة المرور؟» في الصفحة نفسها وسنرسل إليك رمزًا.",
}

DOCUMENTS = {
    "en": "To start, your passport and the medical reports you already have, for example letters from your doctor, laboratory results and scans. PDF, JPG, PNG and DICOM files work. Your coordinator tells you if the hospital needs more.",
    "fr": "Pour commencer, votre passeport et les documents médicaux que vous avez déjà : lettres de votre médecin, résultats d'analyses, imagerie. Les fichiers PDF, JPG, PNG et DICOM conviennent. Votre coordinateur vous prévient si l'hôpital a besoin d'autre chose.",
    "de": "Für den Anfang Ihren Reisepass und die Befunde, die Sie schon haben, zum Beispiel Arztbriefe, Laborwerte und Aufnahmen. Möglich sind PDF, JPG, PNG und DICOM. Ihre Koordination sagt Ihnen, wenn das Krankenhaus mehr braucht.",
    "ar": "للبداية جواز سفرك والتقارير الطبية المتوفرة لديك، مثل رسائل طبيبك ونتائج المختبر وصور الأشعة. نقبل ملفات PDF وJPG وPNG وDICOM. وسيخبرك منسقك إذا احتاج المستشفى إلى المزيد.",
}

COST = {
    "en": "That depends on the treatment, the hospital and your health. Our comparison page shows estimates for your country and for India. The treatment, travel, stay and our fee stand there separately, each with its source. You get a quotation after a hospital has read your reports.",
    "fr": "Cela dépend du traitement, de l'hôpital et de votre état de santé. Notre page de comparaison montre des estimations pour votre pays et pour l'Inde. Le traitement, le voyage, le séjour et nos frais y figurent séparément, avec leur source. L'hôpital établit un devis après avoir lu vos documents.",
    "de": "Das hängt von der Behandlung, dem Krankenhaus und Ihrem Gesundheitszustand ab. Unsere Vergleichsseite zeigt Schätzungen für Ihr Land und für Indien. Behandlung, Reise, Unterkunft und unsere Gebühr stehen dort getrennt und mit Quelle. Einen Kostenvoranschlag bekommen Sie, sobald ein Krankenhaus Ihre Befunde gelesen hat.",
    "ar": "يعتمد ذلك على العلاج والمستشفى وحالتك الصحية. تعرض صفحة المقارنة تقديرات لبلدك وللهند، وتظهر فيها تكاليف العلاج والسفر والإقامة ورسومنا كلٌّ على حدة مع مصدر كل رقم. ويصدر المستشفى عرض السعر بعد قراءة تقاريرك.",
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
LINK_TREATMENTS = {"en": "All treatments", "fr": "Tous les traitements", "de": "Alle Behandlungen", "ar": "جميع العلاجات"}
LINK_HOSPITALS = {"en": "Partner hospitals", "fr": "Hôpitaux partenaires", "de": "Partnerkrankenhäuser", "ar": "المستشفيات الشريكة"}
LINK_DOCTORS = {"en": "Doctors", "fr": "Médecins", "de": "Ärztinnen und Ärzte", "ar": "الأطباء"}
LINK_ACCOUNT = {"en": "Create an account", "fr": "Créer un compte", "de": "Konto anlegen", "ar": "إنشاء حساب"}
LINK_SIGN_IN = {"en": "Sign in", "fr": "Se connecter", "de": "Anmelden", "ar": "تسجيل الدخول"}
LINK_HOW = {"en": "How it works", "fr": "Comment ça marche", "de": "So funktioniert es", "ar": "كيف نعمل"}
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
