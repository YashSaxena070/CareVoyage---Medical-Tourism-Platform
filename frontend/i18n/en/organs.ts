import type { SpecialtySlug } from "../slugs";

/** General facts for the 3D view. They describe a place in the body and never judge a person's health. */
export const organs = {
  about: {
    cardiology: "Care for the heart and its vessels, from narrow arteries to worn valves.",
    orthopedics: "Care for bones, joints and ligaments, for example when a knee or a hip is worn.",
    oncology: "Cancer care that surgeons, oncologists and radiotherapists plan together.",
    neurology: "Care for the brain and nerves, with operations that are first planned on images.",
    dental: "From a single implant to a complete set of teeth, planned in stages.",
    "cosmetic-plastic-surgery": "Operations that change or restore appearance, after an honest talk about what is possible.",
    fertility: "Help on the way to a pregnancy, with clear information about chances and legal rules.",
    ophthalmology: "Care for cloudy lenses and poor eyesight, usually without a night in the hospital.",
    gastroenterology: "Care for the digestive organs, often through small cuts.",
    "organ-transplantation": "Transplants, usually with a living donor, after checks of both people and official approval.",
    "spine-surgery": "Operations on discs and vertebrae when other treatment has not helped enough.",
    "bariatric-surgery": "Operations against severe overweight, followed by a lasting change in eating habits.",
  } satisfies Record<SpecialtySlug, string>,

  /** Names for the narrow places below the pictures. \u00ad is where a long word may break. */
  short: {
    dental: "Dental treatments",
    "cosmetic-plastic-surgery": "Cosmetic surgery",
    fertility: "Fertility treatments",
    ophthalmology: "Ophthalmology",
    gastroenterology: "Gastro\u00adenterology",
    "organ-transplantation": "Organ transplants",
    "spine-surgery": "Spine surgery",
    "bariatric-surgery": "Bariatric surgery",
  },
  places: {
    heart: {
      arteries: { title: "Coronary arteries", text: "They bring blood to the heart muscle. A stent holds a narrow artery open, a bypass leads the blood around it." },
      valves: { title: "Heart valves", text: "Four valves keep the blood flowing in one direction. A worn valve can be repaired or replaced." },
      aorta: { title: "Aorta", text: "The largest artery of the body. All the blood that the left side of the heart pumps out passes through it." },
      muscle: { title: "Heart muscle", text: "It contracts about 100,000 times a day and moves roughly 7,000 litres of blood." },
    },
    brain: {
      cortex: { title: "Cerebral cortex", text: "In the folded outer layer we think, speak and plan movements. Surgeons map it before they remove a tumour." },
      deep: { title: "Deep nuclei", text: "Small centres that help to control movement. In deep brain stimulation, thin electrodes send them gentle pulses." },
      cerebellum: { title: "Cerebellum", text: "It keeps movements smooth and the body in balance." },
    },
    spine: {
      disc: { title: "Disc", text: "Discs cushion the vertebrae. In a microdiscectomy, the part that presses on a nerve is removed through a small cut." },
      vertebra: { title: "Vertebra", text: "Vertebrae carry the weight of the body. A fusion joins two of them, so that they no longer move against each other." },
      nerve: { title: "Nerve root", text: "Nerves leave the spine between the vertebrae. Pressure on one of them can send pain into the leg." },
    },
    stomach: {
      sleeve: { title: "New stomach", text: "A narrow tube remains after the operation. It holds much less food, so people feel full sooner." },
      removed: { title: "Removed part", text: "Surgeons take out around 80 percent of the stomach. This step cannot be undone." },
    },
    eye: {
      cornea: { title: "Cornea", text: "The clear front window of the eye. LASIK reshapes it with a laser, so that light meets on the retina." },
      lens: { title: "Lens", text: "A cataract is a lens that has become cloudy. It is replaced by a clear artificial one." },
      retina: { title: "Retina", text: "It turns light into signals, which travel along the optic nerve to the brain." },
    },
    tooth: {
      implant: { title: "Implant", text: "A small titanium screw takes the place of the root. Over some months, the bone grows onto it." },
      crown: { title: "Crown", text: "The visible part. Its colour and shape are matched to the teeth next to it." },
      tooth: { title: "Natural tooth", text: "Its roots hold it in the jaw. Dentists keep natural teeth whenever that makes sense." },
    },
    kidney: {
      kidney: { title: "Kidney", text: "Two kidneys clean the blood all day long. A single healthy one can do the work of both." },
      inside: { title: "Inside a kidney", text: "About a million tiny filters turn waste and spare water into urine." },
      vessels: { title: "Renal vessels", text: "About a litre of blood flows through the kidneys every minute. The vessels of a new kidney are joined to those in the pelvis." },
    },
    liver: {
      liver: { title: "Liver", text: "It cleans the blood and helps with digestion. Because it can grow back, a living person can donate a part." },
      gallbladder: { title: "Gallbladder", text: "It stores bile from the liver. People can live well without it." },
      vessels: { title: "Vessels and bile ducts", text: "In a transplant, surgeons join the vessels and bile ducts of the new liver to those of the patient." },
    },
    digestion: {
      colon: { title: "Large intestine", text: "It takes water out of the food. Surgeons can remove a diseased part and often join the healthy ends again." },
      gallbladder: { title: "Gallbladder", text: "It stores bile. When stones cause trouble, it is usually removed through small cuts." },
      liver: { title: "Liver", text: "It makes the bile that helps to digest fat, and it processes what the intestine takes in." },
    },
    cell: {
      nucleus: { title: "Cell nucleus", text: "It holds the genes. Cancer starts when changes in them make cells divide without control." },
      receptor: { title: "Receptors", text: "They receive signals, for example from hormones. After breast surgery, tests for them guide further treatment." },
      membrane: { title: "Cell membrane", text: "This thin skin decides what may enter the cell and what may leave it." },
    },
    embryo: {
      embryo: { title: "Embryo", text: "About three days after fertilisation it has eight cells. It can be transferred to the womb or frozen." },
      shell: { title: "Protective shell", text: "It surrounds the egg cell. The embryo leaves it before it settles in the womb." },
      sperm: { title: "Sperm cells", text: "One of them has to enter the egg. If needed, the laboratory injects it directly." },
    },
    skin: {
      hair: { title: "Hair", text: "In a hair transplant, roots from the back of the head move to places where hair has become thin." },
      root: { title: "Hair root", text: "Each root makes new hair in cycles. Transplanted roots usually keep growing in their new place." },
      surface: { title: "Skin", text: "The outer layer renews itself about once a month and protects what lies beneath." },
    },
    knee: {
      cartilage: { title: "Cartilage", text: "This smooth layer lets the bones glide. When it is worn away, an artificial surface can replace it." },
      ligament: { title: "Cruciate ligament", text: "It keeps the knee stable. A torn one is rebuilt with a tendon, often from the patient's own leg." },
      meniscus: { title: "Meniscus", text: "Two crescent-shaped pads absorb shocks between the thigh bone and the shin bone." },
    },
    hip: {
      joint: { title: "Artificial joint", text: "A new ball turns in a new cup. Together they replace the worn surfaces of the hip." },
      stem: { title: "Stem", text: "A metal stem holds the ball in the thigh bone. Bone grows onto it, or cement keeps it in place." },
      pelvis: { title: "Pelvis", text: "The cup sits in the pelvis, which carries the upper body with every step." },
    },
  },
};

export const stage = {
  choose: "Choose a specialty",
  invite: "See what is treated, what it usually costs in India and who you can talk to first.",
  model: "Interactive 3D model: {name}",
  drag: "Drag to turn",
  left: "Turn left",
  right: "Turn right",
  pause: "Pause all movement",
  play: "Start movement again",
  treatments: "Treatments",
  stay: "In India",
  talk: "Speak to a specialist first",
  allDoctors: "All doctors",
  more: "About this treatment",
  note: "General information, not medical advice",
};
