-- FICTIONAL DEMO DATA. Loaded only by the dev and test profiles (see spring.flyway.locations).
-- Hospitals, doctors, stays, stories and prices below are invented. Every row carries is_demo = true
-- or an ILLUSTRATIVE marker, and the UI labels it. No accreditation is seeded on purpose.

-- ---------------------------------------------------------------- treatments
WITH kind(kind, steps, included, excluded, extra) AS (VALUES
    ('inpatient',
     '[{"title":"Case review","detail":"The hospital reads your reports and may ask for recent tests."},
       {"title":"Video consultation","detail":"A specialist discusses options, risks and whether you are suitable."},
       {"title":"Arrival and tests","detail":"Blood work, imaging and an anaesthesia check are repeated in India."},
       {"title":"Procedure and stay","detail":"Surgery is followed by monitored recovery on the ward."},
       {"title":"Recovery before flying","detail":"Reviews and rehabilitation continue until the doctor clears you to travel."}]'::jsonb,
     ARRAY['Surgeon and anaesthetist fees','Operating theatre charges','Room and nursing for the planned stay','Routine medicines during the stay','Pre-operative tests listed in the package'],
     ARRAY['Flights and visa fees','Hotel stay before and after admission','Treatment of unrelated conditions','Extended stay caused by complications'],
     ARRAY['Extra imaging or laboratory tests','Upgraded room or implant','Physiotherapy after discharge','Medicines to take home']),
    ('transplant',
     '[{"title":"Case review","detail":"The transplant team reviews patient and donor records."},
       {"title":"Video consultation","detail":"Specialists explain the process, risks and legal requirements."},
       {"title":"Legal approval","detail":"An authorisation committee examines the donor relationship and documents."},
       {"title":"Surgery and close monitoring","detail":"Patient and donor are operated on and monitored in intensive care."},
       {"title":"Medicine adjustment","detail":"Frequent reviews continue until doses are stable and travel is approved."}]'::jsonb,
     ARRAY['Transplant team fees','Operating theatre and intensive care','Donor surgery and stay','Medicines during admission','Compatibility tests listed in the package'],
     ARRAY['Flights and visa fees','Accommodation outside the hospital','Lifelong medicines after discharge','Legal and embassy document fees'],
     ARRAY['Additional compatibility tests','Longer intensive care stay','Readmission during recovery','Medicine level monitoring']),
    ('daycare',
     '[{"title":"Case review","detail":"The clinic reads your reports and photographs or scans."},
       {"title":"Video consultation","detail":"A specialist explains what is realistic and whether you are suitable."},
       {"title":"Assessment in India","detail":"Measurements and tests are repeated in person."},
       {"title":"Procedure","detail":"Most patients leave the same day or the next morning."},
       {"title":"Review visits","detail":"One or more checks take place before you fly home."}]'::jsonb,
     ARRAY['Specialist fees','Procedure room charges','Standard consumables','Routine review visits in India'],
     ARRAY['Flights and visa fees','Hotel stay','Treatment of unrelated conditions','Revision procedures'],
     ARRAY['Premium lens or material','Extra tests','Medicines to take home']),
    ('dental',
     '[{"title":"Scan review","detail":"The dentist reviews your X-rays or scan and medical history."},
       {"title":"Video consultation","detail":"You receive a staged plan and the number of visits needed."},
       {"title":"First visit","detail":"Preparation, implant placement or temporary restorations are completed."},
       {"title":"Healing period","detail":"Bone and gums heal, usually at home."},
       {"title":"Final restoration","detail":"Permanent teeth are fitted and adjusted."}]'::jsonb,
     ARRAY['Dentist fees','Local anaesthesia','Materials named in the plan','Temporary restoration'],
     ARRAY['Flights and visa fees','Hotel stay','Bone graft or sinus lift unless listed','Replacement of lost temporary teeth'],
     ARRAY['Bone grafting','Sedation','Premium implant system']),
    ('cycle',
     '[{"title":"Records review","detail":"Previous cycles, scans and hormone tests are reviewed."},
       {"title":"Video consultation","detail":"The specialist explains the plan and legal eligibility in India."},
       {"title":"Stimulation","detail":"Daily injections with regular scans over roughly two weeks."},
       {"title":"Retrieval and transfer","detail":"Eggs are collected, fertilised and an embryo is transferred when appropriate."},
       {"title":"Follow-up","detail":"A test and early scan can be arranged at home."}]'::jsonb,
     ARRAY['Specialist fees','Monitoring scans','Egg retrieval','Laboratory fertilisation','One embryo transfer'],
     ARRAY['Flights and visa fees','Hotel stay','Stimulation medicines unless listed','Genetic testing of embryos'],
     ARRAY['Stimulation medicines','Embryo freezing and storage','Additional cycles'])
), src(slug, specialty, kind, name, summary, description, duration, hs_min, hs_max, in_min, in_max, popular) AS (VALUES
    ('coronary-artery-bypass-surgery','cardiology','inpatient','Coronary artery bypass surgery','Open-heart surgery that routes blood around narrowed coronary arteries.','Coronary artery bypass surgery uses a healthy blood vessel from the chest, arm or leg to carry blood past a blocked artery. It is considered when several arteries are narrowed or when stents are not a good option. Recovery is gradual, and cardiac rehabilitation is an important part of the result.','3 to 6 hours',7,10,18,25,true),
    ('heart-valve-replacement','cardiology','inpatient','Heart valve replacement','Replacement of a damaged heart valve with a mechanical or tissue valve.','A valve that is too narrow or leaks makes the heart work harder. Depending on the valve, age and general health, the team may suggest open surgery or a less invasive approach. The choice between a mechanical and a tissue valve affects long-term medicines.','3 to 5 hours',7,10,18,25,false),
    ('coronary-angioplasty','cardiology','inpatient','Coronary angioplasty and stent','A catheter procedure that opens a narrowed heart artery and places a stent.','A thin tube is passed from the wrist or groin to the heart. A small balloon widens the narrowed section and a stent keeps it open. Most people are walking the next day, and blood-thinning medicines continue for months.','1 to 2 hours',2,3,7,12,false),
    ('total-knee-replacement','orthopedics','inpatient','Total knee replacement','Replacement of a worn knee joint to relieve pain and improve movement.','Damaged joint surfaces are replaced with metal and plastic components. It is usually considered when pain limits daily life despite exercises, injections and medicines. Physiotherapy starts within a day of surgery and continues for several months at home.','1.5 to 2 hours',4,6,14,21,true),
    ('total-hip-replacement','orthopedics','inpatient','Total hip replacement','Replacement of a damaged hip joint with an artificial joint.','The ball and socket of the hip are replaced to reduce pain from arthritis, injury or loss of blood supply. Different implant materials suit different ages and activity levels. Walking with support usually begins the day after surgery.','1.5 to 2 hours',4,6,14,21,true),
    ('acl-reconstruction','orthopedics','inpatient','ACL reconstruction','Keyhole surgery that rebuilds a torn knee ligament.','A graft, often taken from the patient''s own tendon, replaces the torn anterior cruciate ligament. It is considered for people whose knee gives way or who want to return to sport. Full rehabilitation takes many months.','1 to 2 hours',1,2,10,14,false),
    ('breast-cancer-surgery','oncology','inpatient','Breast cancer surgery','Removal of a breast tumour, with reconstruction planned where suitable.','Surgery may remove the tumour alone or the whole breast, and nearby lymph nodes may be checked. A tumour board plans surgery together with any chemotherapy, radiotherapy or hormone treatment. The plan depends on the stage and biology of the tumour.','2 to 4 hours',3,5,14,28,false),
    ('bone-marrow-transplant','oncology','transplant','Bone marrow transplant','Replacement of diseased bone marrow with healthy stem cells.','High-dose treatment is followed by an infusion of the patient''s own or a donor''s stem cells. It is used for some blood cancers and blood disorders. A long isolation period and close monitoring are needed while the new marrow starts to work.','Several weeks',25,35,60,100,false),
    ('brain-tumour-surgery','neurology','inpatient','Brain tumour surgery','Removal of all or part of a brain tumour through a planned opening in the skull.','Surgeons use imaging guidance to remove as much tumour as is safe. The result depends on the type and location of the tumour. Further treatment is decided after the tissue has been examined.','4 to 8 hours',7,12,21,30,false),
    ('deep-brain-stimulation','neurology','inpatient','Deep brain stimulation','An implanted device that can ease some movement disorder symptoms.','Thin electrodes are placed in specific areas of the brain and connected to a small battery under the skin. It is considered for selected people with Parkinson''s disease, tremor or dystonia whose symptoms are no longer controlled by medicines. The device is adjusted over several visits.','4 to 6 hours',5,8,18,28,false),
    ('dental-implants','dental','dental','Dental implants','A titanium root and crown that replace a missing tooth.','An implant is placed in the jaw and left to heal before the final crown is attached. Bone quality, gum health and smoking influence the result. Two visits a few months apart are common.','1 to 2 hours per visit',0,0,5,10,true),
    ('full-mouth-rehabilitation','dental','dental','Full-mouth rehabilitation','Staged rebuilding of most or all teeth.','Crowns, bridges and implants are combined to restore chewing and appearance. The dentist plans the bite first, then works in stages. Several appointments over one or two visits are normal.','Several sessions',0,0,10,21,false),
    ('rhinoplasty','cosmetic-plastic-surgery','daycare','Rhinoplasty','Surgery that reshapes the nose for breathing or appearance.','Bone and cartilage are adjusted through small incisions. Swelling settles slowly and the final shape can take a year. A careful discussion of expectations comes before any decision.','2 to 3 hours',1,1,10,14,false),
    ('hair-transplant','cosmetic-plastic-surgery','daycare','Hair transplant','Movement of healthy hair follicles to thinning areas.','Follicles are taken from the back of the scalp and placed one by one. Transplanted hair usually sheds and then regrows over several months. The number of grafts depends on donor hair and the area to cover.','5 to 8 hours',0,0,4,6,false),
    ('ivf-cycle','fertility','cycle','IVF treatment cycle','Eggs are fertilised in the laboratory and an embryo is transferred.','In vitro fertilisation may help couples who have not conceived with simpler treatment. Success depends on age, diagnosis and embryo quality, and no clinic can promise a pregnancy. Treatment follows Indian assisted reproduction law, which sets eligibility rules.','About 4 weeks',0,0,21,30,true),
    ('cataract-surgery','ophthalmology','daycare','Cataract surgery','Replacement of a cloudy natural lens with a clear artificial lens.','The cloudy lens is removed through a tiny opening and replaced. Vision often improves within days. Lens choice affects whether glasses are needed for near or distance vision.','20 to 40 minutes per eye',0,0,5,9,true),
    ('lasik-eye-surgery','ophthalmology','daycare','LASIK eye surgery','Laser reshaping of the cornea to reduce dependence on glasses.','A laser changes the shape of the cornea to correct focusing. Corneal thickness, dry eyes and a stable prescription decide whether someone is suitable. Most people return to normal activity within a few days.','20 to 30 minutes',0,0,3,6,false),
    ('gallbladder-removal','gastroenterology','inpatient','Keyhole gallbladder removal','Laparoscopic removal of the gallbladder, usually for gallstones.','The gallbladder is removed through small openings in the abdomen. People can live normally without it. Most go home within a day or two.','1 to 2 hours',1,2,7,10,false),
    ('colorectal-surgery','gastroenterology','inpatient','Colorectal surgery','Removal of a diseased section of the bowel.','Surgery is used for cancer, severe inflammation or repeated infection of the bowel. It can often be done with keyhole techniques. Some patients need a temporary stoma while the bowel heals.','2 to 5 hours',6,9,18,25,false),
    ('kidney-transplant','organ-transplantation','transplant','Kidney transplant','Replacement of a failing kidney with one from a living related donor.','Indian law requires proof of the relationship between donor and patient and approval by an authorisation committee. Tests check that both people are healthy enough. Medicines to prevent rejection are needed for as long as the kidney works.','3 to 4 hours',10,14,45,60,false),
    ('liver-transplant','organ-transplantation','transplant','Living-donor liver transplant','Transplant of part of a healthy liver from a related donor.','A section of the donor''s liver is transplanted, and both parts grow over the following weeks. Legal approval and detailed donor checks come first. The recovery is long and needs a companion in India.','8 to 12 hours',18,25,60,90,true),
    ('spinal-fusion','spine-surgery','inpatient','Spinal fusion','Joining of two or more vertebrae to stabilise the spine.','Screws and bone graft hold the vertebrae together while they heal into one bone. It is considered for instability, deformity or some disc problems. Walking begins early, but lifting is restricted for months.','3 to 5 hours',4,6,14,21,false),
    ('microdiscectomy','spine-surgery','inpatient','Microdiscectomy','Removal of the part of a slipped disc that presses on a nerve.','A small incision and a microscope are used to free the nerve. It mainly helps leg pain rather than back pain. Most people walk the same day.','1 to 1.5 hours',1,2,8,12,false),
    ('sleeve-gastrectomy','bariatric-surgery','inpatient','Sleeve gastrectomy','Keyhole surgery that reduces the size of the stomach.','Around three quarters of the stomach is removed, which reduces appetite and portion size. It is considered when other approaches have not worked and weight is harming health. Lifelong nutrition follow-up is essential.','1 to 2 hours',2,3,8,12,true)
)
INSERT INTO treatments (id, specialty_id, slug, name, summary, description, process_steps, procedure_duration,
    hospital_stay_min_days, hospital_stay_max_days, india_stay_min_days, india_stay_max_days,
    included_services, excluded_services, additional_expenses, medical_disclaimer, popular)
SELECT gen_random_uuid(), s.id, src.slug, src.name, src.summary, src.description, k.steps, src.duration,
    src.hs_min, src.hs_max, src.in_min, src.in_max, k.included, k.excluded, k.extra,
    'This page is general information, not medical advice. Only a licensed doctor who has reviewed your case can say whether this treatment is suitable for you, and results differ from person to person.',
    src.popular
FROM src JOIN specialties s ON s.slug = src.specialty JOIN kind k ON k.kind = src.kind
ON CONFLICT (slug) DO UPDATE SET name = excluded.name, summary = excluded.summary, description = excluded.description,
    process_steps = excluded.process_steps, included_services = excluded.included_services,
    excluded_services = excluded.excluded_services, additional_expenses = excluded.additional_expenses, updated_at = now();

-- ---------------------------------------------------------------- illustrative benchmarks
WITH base(slug, us_min, us_max, in_min, in_max) AS (VALUES
    ('coronary-artery-bypass-surgery',70000,130000,350000,650000), ('heart-valve-replacement',90000,170000,450000,850000),
    ('coronary-angioplasty',28000,55000,180000,380000), ('total-knee-replacement',32000,55000,280000,520000),
    ('total-hip-replacement',32000,58000,300000,560000), ('acl-reconstruction',18000,38000,160000,320000),
    ('breast-cancer-surgery',20000,55000,220000,480000), ('bone-marrow-transplant',220000,420000,1500000,2800000),
    ('brain-tumour-surgery',60000,140000,400000,800000), ('deep-brain-stimulation',70000,120000,1100000,1700000),
    ('dental-implants',3000,6000,35000,75000), ('full-mouth-rehabilitation',25000,60000,250000,650000),
    ('rhinoplasty',7000,15000,90000,220000), ('hair-transplant',6000,15000,60000,160000),
    ('ivf-cycle',14000,25000,150000,280000), ('cataract-surgery',3500,7000,35000,110000),
    ('lasik-eye-surgery',3000,5500,40000,110000), ('gallbladder-removal',12000,28000,90000,190000),
    ('colorectal-surgery',35000,75000,350000,650000), ('kidney-transplant',250000,420000,700000,1200000),
    ('liver-transplant',450000,800000,2000000,3200000), ('spinal-fusion',60000,120000,400000,750000),
    ('microdiscectomy',18000,40000,180000,340000), ('sleeve-gastrectomy',16000,27000,280000,480000)
), market(iso, factor, per_usd) AS (VALUES
    ('US',1.00,1.00), ('GB',0.48,0.75), ('CA',0.55,1.39), ('AU',0.58,1.52), ('DE',0.50,0.86), ('FR',0.46,0.86), ('AE',0.52,3.67), ('SA',0.47,3.75)
), rows AS (
    SELECT b.slug, m.iso, round((b.us_min * m.factor * m.per_usd)::numeric, -2) AS amount_min, round((b.us_max * m.factor * m.per_usd)::numeric, -2) AS amount_max
    FROM base b CROSS JOIN market m
    UNION ALL SELECT slug, 'IN', in_min, in_max FROM base
)
INSERT INTO treatment_benchmarks (id, treatment_id, country_id, amount_min, amount_max, currency_code, source_name, reliability, notes, is_demo)
SELECT gen_random_uuid(), t.id, c.id, r.amount_min, r.amount_max,
    CASE c.iso_code WHEN 'IN' THEN 'INR' ELSE c.currency_code END,
    'CareVoyage demo model', 'ILLUSTRATIVE', 'Invented for demonstration. Replace with a cited source before launch.', true
FROM rows r JOIN treatments t ON t.slug = r.slug JOIN countries c ON c.iso_code = r.iso
ON CONFLICT (treatment_id, country_id) DO NOTHING;

INSERT INTO travel_cost_estimates (id, country_id, flight_min_inr, flight_max_inr, visa_inr, stay_night_min_inr, stay_night_max_inr, source_name, reliability, is_demo)
SELECT gen_random_uuid(), c.id, v.fmin, v.fmax, v.visa, 3500, 7500, 'CareVoyage demo model', 'ILLUSTRATIVE', true
FROM (VALUES ('US',75000,140000,9000), ('GB',50000,95000,9000), ('CA',80000,145000,9000), ('AU',60000,115000,8000), ('DE',48000,90000,8000),
    ('FR',48000,90000,8000), ('AE',15000,35000,8000), ('SA',20000,42000,8000)) AS v(iso, fmin, fmax, visa)
JOIN countries c ON c.iso_code = v.iso
ON CONFLICT (country_id) DO NOTHING;

-- ---------------------------------------------------------------- fictional hospitals
WITH src(slug, name, city, state, summary, description, est, beds, airport, km, featured, languages, facilities, specialties) AS (VALUES
    ('samavani-institute-bengaluru','Samavani Institute of Medical Sciences','Bengaluru','Karnataka','Multispeciality teaching hospital with a dedicated international patient floor.','Samavani brings cardiac, orthopaedic, neurological and transplant teams together on one campus. International patients have a separate reception, interpreters on request and a rehabilitation centre next to the wards.',2004,520,'Kempegowda International Airport',32,true,ARRAY['en','hi','ar'],ARRAY['International patient lounge','Interpreter service','Rehabilitation centre','24-hour pharmacy','Hybrid operating theatre'],ARRAY['cardiology','orthopedics','neurology','organ-transplantation','gastroenterology']),
    ('northlight-hospital-gurugram','Northlight Superspeciality Hospital','Gurugram','Haryana','Large tertiary hospital close to Delhi airport, known for complex surgery.','Northlight focuses on complex cancer, spine and brain surgery. The hospital runs a daily tumour board and offers family suites so a companion can stay in the room.',2011,640,'Indira Gandhi International Airport',14,true,ARRAY['en','hi','fr','ar'],ARRAY['Family suites','Tumour board','Prayer room','Airport desk','Tele-ICU'],ARRAY['oncology','neurology','spine-surgery','cardiology','organ-transplantation']),
    ('harbourline-heart-chennai','Harbourline Heart Institute','Chennai','Tamil Nadu','Focused cardiac centre with its own rehabilitation programme.','Harbourline treats only heart and vascular conditions. Every patient meets the rehabilitation team before surgery, and the same team follows progress remotely after discharge.',1998,210,'Chennai International Airport',11,true,ARRAY['en','ar'],ARRAY['Cardiac rehabilitation gym','Dedicated cardiac ICU','Interpreter service','Vegetarian and halal kitchen'],ARRAY['cardiology']),
    ('palmgrove-orthopaedic-kochi','Palmgrove Orthopaedic and Spine Hospital','Kochi','Kerala','Joint and spine hospital with recovery rooms facing the garden.','Palmgrove performs joint replacement, ligament and spine surgery, and pairs each patient with one physiotherapist for the whole stay. Step-free rooms and hydrotherapy support early walking.',2009,160,'Cochin International Airport',22,true,ARRAY['en','ar','de'],ARRAY['Hydrotherapy pool','Step-free rooms','Gait laboratory','Companion beds'],ARRAY['orthopedics','spine-surgery']),
    ('tidewater-cancer-mumbai','Tidewater Cancer Centre','Mumbai','Maharashtra','Comprehensive cancer centre with surgery, radiotherapy and transplant.','Tidewater plans every case at a weekly multidisciplinary meeting. Patients receive a written plan in plain language and a named nurse for questions between visits.',2006,300,'Chhatrapati Shivaji Maharaj International Airport',9,false,ARRAY['en','hi','fr'],ARRAY['Radiotherapy suite','Day-care chemotherapy','Named nurse programme','Wig and prosthesis service'],ARRAY['oncology']),
    ('rosestone-eye-dental-jaipur','Rosestone Eye and Dental Centre','Jaipur','Rajasthan','Day-care centre for eye surgery and dental rehabilitation.','Rosestone combines ophthalmology and dentistry in one quiet building. Digital planning means most patients know their full schedule before they book a flight.',2015,24,'Jaipur International Airport',8,false,ARRAY['en','hi','fr'],ARRAY['Digital dental laboratory','Laser suite','Hotel shuttle'],ARRAY['ophthalmology','dental']),
    ('banyan-court-pune','Banyan Court Women and Fertility Hospital','Pune','Maharashtra','Fertility and women''s health hospital with an on-site laboratory.','Banyan Court offers fertility treatment and gynaecology with counselling at every stage. The team explains legal eligibility for international couples before any payment is made.',2013,90,'Pune International Airport',10,false,ARRAY['en','hi','ar'],ARRAY['On-site embryology laboratory','Counselling rooms','Private suites'],ARRAY['fertility']),
    ('deccan-arc-hyderabad','Deccan Arc Hospital','Hyderabad','Telangana','Multispeciality hospital for metabolic, digestive and reconstructive surgery.','Deccan Arc runs a long-term nutrition programme for bariatric patients and a reconstructive surgery unit. Video follow-up is included for the first year in its bariatric programme.',2010,380,'Rajiv Gandhi International Airport',28,true,ARRAY['en','hi','ar'],ARRAY['Nutrition clinic','Robotic surgery theatre','Interpreter service','Serviced apartments on campus'],ARRAY['bariatric-surgery','gastroenterology','cosmetic-plastic-surgery','orthopedics'])
), ins AS (
    INSERT INTO hospitals (id, slug, name, city, state, address, summary, description, contact_email, contact_phone, established_year, bed_count,
        nearest_airport, airport_distance_km, facilities, languages, status, verified_at, featured, is_demo)
    SELECT gen_random_uuid(), slug, name, city, state, 'Fictional address, ' || city || ', ' || state, summary, description,
        'international@' || split_part(slug, '-', 1) || '.example', '+91 00000 00000', est, beds, airport, km, facilities, languages,
        'VERIFIED', now(), featured, true
    FROM src ON CONFLICT (slug) DO NOTHING RETURNING id, slug
)
INSERT INTO hospital_specialties (hospital_id, specialty_id)
SELECT ins.id, s.id FROM ins JOIN src ON src.slug = ins.slug JOIN specialties s ON s.slug = ANY (src.specialties)
ON CONFLICT DO NOTHING;

INSERT INTO hospital_treatments (id, hospital_id, treatment_id, package_name, description, price_min_inr, price_max_inr, stay_days,
    included, excluded, price_source, status, is_demo)
SELECT gen_random_uuid(), h.id, t.id, 'Standard package',
    'Indicative range for a routine case with a shared or single room. The hospital confirms the price after reviewing your reports.',
    round(b.amount_min * f.factor, -3), round(b.amount_max * f.factor, -3), t.hospital_stay_max_days,
    t.included_services, t.excluded_services, 'ILLUSTRATIVE', 'PUBLISHED', true
FROM (VALUES ('samavani-institute-bengaluru',1.05), ('northlight-hospital-gurugram',1.15), ('harbourline-heart-chennai',0.95),
    ('palmgrove-orthopaedic-kochi',0.90), ('tidewater-cancer-mumbai',1.10), ('rosestone-eye-dental-jaipur',0.88),
    ('banyan-court-pune',0.98), ('deccan-arc-hyderabad',0.94)) AS f(slug, factor)
JOIN hospitals h ON h.slug = f.slug
JOIN hospital_specialties hs ON hs.hospital_id = h.id
JOIN treatments t ON t.specialty_id = hs.specialty_id
JOIN treatment_benchmarks b ON b.treatment_id = t.id AND b.is_demo
JOIN countries c ON c.id = b.country_id AND c.iso_code = 'IN'
ON CONFLICT (hospital_id, treatment_id, package_name) DO NOTHING;

-- ---------------------------------------------------------------- fictional doctors
WITH src(slug, hospital, name, headline, years, fee, featured, languages, qualifications, specialties, bio) AS (VALUES
    ('dr-ananya-raghunath','samavani-institute-bengaluru','Dr. Ananya Raghunath','Cardiac surgeon',19,3500,true,ARRAY['en','hi'],ARRAY['MBBS','MS General Surgery','MCh Cardiothoracic Surgery'],ARRAY['cardiology'],'Performs bypass and valve surgery and explains each option with drawings before asking for a decision.'),
    ('dr-imran-qadri','samavani-institute-bengaluru','Dr. Imran Qadri','Transplant and liver surgeon',22,4500,false,ARRAY['en','hi','ar'],ARRAY['MBBS','MS General Surgery','MCh Surgical Gastroenterology'],ARRAY['organ-transplantation','gastroenterology'],'Leads the living-donor programme and meets every donor separately before surgery is planned.'),
    ('dr-leela-venkataraman','samavani-institute-bengaluru','Dr. Leela Venkataraman','Joint replacement surgeon',16,3000,true,ARRAY['en'],ARRAY['MBBS','MS Orthopaedics','Fellowship in Joint Replacement'],ARRAY['orthopedics'],'Focuses on knee and hip replacement with early walking and a written exercise plan for home.'),
    ('dr-arvind-mehrotra','northlight-hospital-gurugram','Dr. Arvind Mehrotra','Spine surgeon',21,4000,true,ARRAY['en','hi'],ARRAY['MBBS','MS Orthopaedics','Fellowship in Spine Surgery'],ARRAY['spine-surgery'],'Treats disc and stability problems and prefers non-surgical options first when they are reasonable.'),
    ('dr-sabine-kulkarni','northlight-hospital-gurugram','Dr. Sabine Kulkarni','Neurosurgeon',18,4500,false,ARRAY['en','de','hi'],ARRAY['MBBS','MCh Neurosurgery'],ARRAY['neurology'],'Works on brain tumours and movement disorders with a dedicated imaging team.'),
    ('dr-rohan-bhattacharya','northlight-hospital-gurugram','Dr. Rohan Bhattacharya','Surgical oncologist',17,4000,false,ARRAY['en','fr'],ARRAY['MBBS','MS General Surgery','MCh Surgical Oncology'],ARRAY['oncology'],'Presents each case to a tumour board and shares the written plan with the patient.'),
    ('dr-meenakshi-sundaram','harbourline-heart-chennai','Dr. Meenakshi Sundaram','Interventional cardiologist',24,3500,true,ARRAY['en'],ARRAY['MBBS','MD Medicine','DM Cardiology'],ARRAY['cardiology'],'Treats narrowed arteries with catheter procedures and runs the remote rehabilitation clinic.'),
    ('dr-yusuf-kandahar','harbourline-heart-chennai','Dr. Yusuf Kandahar','Valve surgeon',20,4000,false,ARRAY['en','ar'],ARRAY['MBBS','MS General Surgery','MCh Cardiothoracic Surgery'],ARRAY['cardiology'],'Specialises in valve repair and replacement and holds consultations in Arabic and English.'),
    ('dr-thomas-elavumkal','palmgrove-orthopaedic-kochi','Dr. Thomas Elavumkal','Hip and knee surgeon',26,3000,true,ARRAY['en','de'],ARRAY['MBBS','MS Orthopaedics','Fellowship in Arthroplasty'],ARRAY['orthopedics'],'Has built a joint programme around one physiotherapist per patient from admission to discharge.'),
    ('dr-nisha-puthenveetil','palmgrove-orthopaedic-kochi','Dr. Nisha Puthenveetil','Sports injury surgeon',12,2500,false,ARRAY['en'],ARRAY['MBBS','MS Orthopaedics','Fellowship in Arthroscopy'],ARRAY['orthopedics','spine-surgery'],'Repairs ligaments and cartilage with keyhole surgery and plans return to sport in stages.'),
    ('dr-farah-deshmukh','tidewater-cancer-mumbai','Dr. Farah Deshmukh','Breast surgeon',15,3500,true,ARRAY['en','hi','fr'],ARRAY['MBBS','MS General Surgery','Fellowship in Breast Oncology'],ARRAY['oncology'],'Combines cancer surgery with reconstruction planning and a named nurse for each patient.'),
    ('dr-karan-shekhawat','rosestone-eye-dental-jaipur','Dr. Karan Shekhawat','Eye surgeon',14,2000,false,ARRAY['en','hi'],ARRAY['MBBS','MS Ophthalmology','Fellowship in Cataract and Refractive Surgery'],ARRAY['ophthalmology'],'Performs cataract and laser surgery and helps patients choose a lens that suits daily life.'),
    ('dr-claire-rathore','rosestone-eye-dental-jaipur','Dr. Claire Rathore','Implant dentist',13,1800,true,ARRAY['en','fr'],ARRAY['BDS','MDS Prosthodontics'],ARRAY['dental'],'Plans implants digitally so that patients know the number of visits before booking travel.'),
    ('dr-shalini-gokhale','banyan-court-pune','Dr. Shalini Gokhale','Fertility specialist',18,2800,true,ARRAY['en','hi'],ARRAY['MBBS','MD Obstetrics and Gynaecology','Fellowship in Reproductive Medicine'],ARRAY['fertility'],'Offers clear, realistic counselling about chances of success before any cycle begins.'),
    ('dr-vikram-nallapati','deccan-arc-hyderabad','Dr. Vikram Nallapati','Bariatric and keyhole surgeon',17,3000,true,ARRAY['en','hi'],ARRAY['MBBS','MS General Surgery','Fellowship in Bariatric Surgery'],ARRAY['bariatric-surgery','gastroenterology'],'Runs weight-loss surgery together with a nutrition team that follows patients for a year.'),
    ('dr-aisha-farooqui','deccan-arc-hyderabad','Dr. Aisha Farooqui','Plastic surgeon',11,2500,false,ARRAY['en','ar','hi'],ARRAY['MBBS','MS General Surgery','MCh Plastic Surgery'],ARRAY['cosmetic-plastic-surgery'],'Performs reconstructive and aesthetic surgery and puts safety limits ahead of requests.')
), ins AS (
    INSERT INTO doctors (id, hospital_id, slug, full_name, headline, bio, qualifications, registration_council, registration_number,
        years_experience, languages, consultation_fee_inr, consultation_minutes, status, verified_at, featured, is_demo)
    SELECT gen_random_uuid(), h.id, src.slug, src.name, src.headline, src.bio, src.qualifications, 'Demo record, no real registration',
        'DEMO-' || lpad((row_number() OVER ())::text, 4, '0'), src.years, src.languages, src.fee, 30, 'VERIFIED', now(), src.featured, true
    FROM src JOIN hospitals h ON h.slug = src.hospital
    ON CONFLICT (slug) DO NOTHING RETURNING id, slug
)
INSERT INTO doctor_specialties (doctor_id, specialty_id)
SELECT ins.id, s.id FROM ins JOIN src ON src.slug = ins.slug JOIN specialties s ON s.slug = ANY (src.specialties)
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------- fictional stays
INSERT INTO accommodations (id, name, stay_type, city, address, near_hospital_id, distance_km, nightly_rate_inr, max_guests, amenities, wheelchair_accessible, is_demo)
SELECT gen_random_uuid(), v.name, v.stay_type, v.city, 'Fictional address', h.id, v.km, v.rate, v.guests, v.amenities, v.wheelchair, true
FROM (VALUES
    ('Jacaranda Serviced Residences','SERVICED_APARTMENT','Bengaluru','samavani-institute-bengaluru',0.8,5200,3,ARRAY['Kitchen','Lift','Laundry','Hospital shuttle'],true),
    ('Lakeside Court Hotel','HOTEL','Bengaluru','samavani-institute-bengaluru',2.4,6800,2,ARRAY['Breakfast','Room service','Airport transfer'],true),
    ('Millennium Garden Suites','HOTEL','Gurugram','northlight-hospital-gurugram',1.1,7200,3,ARRAY['Breakfast','Halal meals','Hospital shuttle'],true),
    ('Neem Tree Apartments','SERVICED_APARTMENT','Gurugram','northlight-hospital-gurugram',1.9,4800,4,ARRAY['Kitchen','Laundry','Lift'],false),
    ('Marina Rest House','GUEST_HOUSE','Chennai','harbourline-heart-chennai',0.6,3200,2,ARRAY['Home-cooked meals','Quiet floor'],false),
    ('Backwater Recovery Residences','SERVICED_APARTMENT','Kochi','palmgrove-orthopaedic-kochi',0.4,4500,3,ARRAY['Step-free access','Kitchen','Physiotherapy room'],true),
    ('Seaface Stay','HOTEL','Mumbai','tidewater-cancer-mumbai',1.3,7600,2,ARRAY['Breakfast','Laundry'],true),
    ('Pink Courtyard Hotel','HOTEL','Jaipur','rosestone-eye-dental-jaipur',1.0,4200,2,ARRAY['Breakfast','Garden','Hospital shuttle'],false),
    ('Koregaon Garden Rooms','GUEST_HOUSE','Pune','banyan-court-pune',1.5,3600,2,ARRAY['Breakfast','Quiet floor'],false),
    ('Arc Campus Apartments','SERVICED_APARTMENT','Hyderabad','deccan-arc-hyderabad',0.2,4900,4,ARRAY['Kitchen','Step-free access','Laundry'],true)
) AS v(name, stay_type, city, hospital, km, rate, guests, amenities, wheelchair)
JOIN hospitals h ON h.slug = v.hospital
ON CONFLICT (name, city) DO NOTHING;

-- The places are invented, so the map shows a public spot in the same city. A stay lies as far away as its description says
UPDATE hospitals h SET latitude = v.latitude, longitude = v.longitude FROM (VALUES
    ('samavani-institute-bengaluru', 12.97630, 77.59290), ('northlight-hospital-gurugram', 28.45950, 77.02660), ('harbourline-heart-chennai', 13.05000, 80.23000),
    ('palmgrove-orthopaedic-kochi', 9.98160, 76.29990), ('tidewater-cancer-mumbai', 19.01760, 72.85610), ('rosestone-eye-dental-jaipur', 26.89000, 75.79000),
    ('banyan-court-pune', 18.52040, 73.85670), ('deccan-arc-hyderabad', 17.44740, 78.37620)
) AS v(slug, latitude, longitude) WHERE h.slug = v.slug AND h.is_demo AND h.latitude IS NULL;
UPDATE accommodations a SET latitude = h.latitude + a.distance_km * 0.8 / 111.2, longitude = h.longitude + a.distance_km * 0.6 / (111.2 * cos(radians(h.latitude)))
FROM hospitals h WHERE h.id = a.near_hospital_id AND a.is_demo AND a.latitude IS NULL;

-- ---------------------------------------------------------------- fictional patient stories
INSERT INTO reviews (id, hospital_id, treatment_id, country_id, display_name, rating, title, body, publish_consent, status, is_demo, created_at)
SELECT gen_random_uuid(), h.id, t.id, c.id, v.name, v.rating, v.title, v.body, true, 'PUBLISHED', true, now() - (v.age || ' days')::interval
FROM (VALUES
    ('Eleanor P.','GB','palmgrove-orthopaedic-kochi','total-knee-replacement',5,'I knew the plan before I booked a flight','The surgeon looked at my X-rays on a video call and told me what the first two weeks would feel like. My coordinator had the stay, the car and the physiotherapy times on one page. I walked to the gate on my own at the airport home.',40),
    ('Daniel R.','US','harbourline-heart-chennai','heart-valve-replacement',5,'Clear numbers, kept separate','What helped us decide was seeing the hospital cost, the travel cost and the agency fee as three different lines. The final bill was close to the quotation, and the one extra test was explained first.',75),
    ('Fatima A.','AE','deccan-arc-hyderabad','sleeve-gastrectomy',4,'Someone answered in my language','I could write to my coordinator in Arabic and get an answer the same day. The follow-up questions after I came home were simple, and a dietitian called when I said I was struggling.',22),
    ('Lukas W.','DE','rosestone-eye-dental-jaipur','dental-implants',5,'Two visits, planned in advance','The dentist sent a schedule for both visits before I paid for anything. I had five quiet days in Jaipur and returned four months later for the final teeth.',120),
    ('Sophie L.','FR','banyan-court-pune','ivf-cycle',4,'Honest about our chances','Nobody promised us a result. The clinic told us our realistic chances and which documents we needed as a foreign couple. That honesty mattered more to us than anything else.',150),
    ('Peter N.','AU','northlight-hospital-gurugram','spinal-fusion',5,'My wife could stay in the room','The family suite made a difficult week easier. The coordinator moved our flight by four days when the surgeon wanted one more review, and rebooked the hotel at the same time.',96)
) AS v(name, iso, hospital, treatment, rating, title, body, age)
JOIN hospitals h ON h.slug = v.hospital JOIN treatments t ON t.slug = v.treatment JOIN countries c ON c.iso_code = v.iso
WHERE NOT EXISTS (SELECT 1 FROM reviews r WHERE r.is_demo AND r.title = v.title);
