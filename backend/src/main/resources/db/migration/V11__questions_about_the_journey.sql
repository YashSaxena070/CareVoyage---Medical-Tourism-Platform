-- What visitors ask first. The assistant answers from this table as well.
UPDATE faqs SET sort_order = sort_order + 1 WHERE sort_order > 3;

INSERT INTO faqs (category, question, answer, featured, sort_order) VALUES
    ('Getting started', 'How does CareVoyage work?', 'CareVoyage is an agency that plans treatment in India with you. You create an account, confirm your identity, and describe the treatment you need with your reports. Once you agree, partner hospitals read them and a doctor talks to you by video. You receive written quotations, compare them and decide. Then your coordinator plans the visa, flights, a place near the hospital and a driver. After your return your doctor follows up with you.', false, 0),
    ('Getting started', 'How long does it take until I can travel?', 'That depends on how soon your reports are complete, when a doctor has time to speak to you, and how long your visa takes. Your dashboard always shows the current step, and your coordinator tells you what is still missing. How long you stay in India depends on the treatment: its page gives an indicative range.', false, 4);
