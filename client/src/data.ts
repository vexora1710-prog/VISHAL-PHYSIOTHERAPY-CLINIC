export type Treatment = { slug: string; name: string; summary: string };

export const treatments: Treatment[] = [
  { slug: 'neuro-rehabilitation', name: 'Neuro Rehabilitation', summary: 'Stroke, Parkinson’s and cerebral palsy rehabilitation planned around individual needs.' },
  { slug: 'post-surgical-rehabilitation', name: 'Post-Surgical Rehabilitation', summary: 'Structured movement and function support following surgery and with care-team guidance.' },
  { slug: 'pain-clinic', name: 'Pain Clinic', summary: 'Assessment-led pain care, including dry needling, cupping, shockwave and laser therapy options.' },
  { slug: 'spine-care', name: 'Spine Care', summary: 'Professional assessment and rehabilitation for back pain and neck pain.' },
  { slug: 'cardio-pulmonary-rehabilitation', name: 'Cardio-Pulmonary Rehabilitation', summary: 'Rehabilitation support for heart and lung conditions, including COPD and asthma.' },
  { slug: 'hand-rehabilitation', name: 'Hand Rehabilitation', summary: 'Support for hand function, including robotic hand gloves and special hand therapy.' },
  { slug: 'sports-injury-rehabilitation-prehab', name: 'Sports Injury Rehabilitation and Prehab', summary: 'Injury rehabilitation and preparation for return to sport or activity.' },
  { slug: 'geriatric-rehabilitation', name: 'Geriatric Rehabilitation', summary: 'Individual rehabilitation support for mobility, balance and daily function in older adults.' },
  { slug: 'womens-health', name: "Women's Health", summary: 'Respectful physiotherapy for postnatal and gynecological rehabilitation needs.' },
  { slug: 'musculoskeletal-rehabilitation', name: 'Musculoskeletal Rehabilitation', summary: 'Assessment-led support for shoulder, knee and hip concerns.' },
  { slug: 'pediatric-rehabilitation', name: 'Pediatric Rehabilitation', summary: 'Support for cerebral palsy and developmental delay in children.' },
  { slug: 'respiratory-physiotherapy', name: 'Respiratory Physiotherapy', summary: 'Chest physiotherapy and breathing-support approaches after assessment.' },
];

export const galleryImages = [
  { src: '/gallery-assets/neuro-rehabilitation.webp', alt: 'Illustrative physiotherapist assisting a patient during a rehabilitation exercise in a modern clinic', name: 'Neuro Rehabilitation', category: 'Rehabilitation', description: 'Guided movement and walking practice can support coordination, balance and everyday mobility.' },
  { src: '/gallery-assets/post-surgical-rehabilitation.webp', alt: 'Illustrative physiotherapist guiding a patient through a leg stretch in a clinic', name: 'Post-Surgical Rehabilitation', category: 'Rehabilitation', description: 'Individualized exercise progression supports a safe return to movement following surgery.' },
  { src: '/gallery-assets/pain-clinic.webp', alt: 'Illustrative electrotherapy applied to a patient’s knee during a physiotherapy session', name: 'Pain Clinic', category: 'Pain & Spine', description: 'Assessment-led care may combine movement guidance with appropriate pain-management techniques.' },
  { src: '/gallery-assets/spine-care.webp', alt: 'Illustrative physiotherapist applying kinesiology tape to a patient’s back', name: 'Spine Care', category: 'Pain & Spine', description: 'Movement assessment and tailored exercise can help address back and neck concerns.' },
  { src: '/gallery-assets/cardio-pulmonary-rehabilitation.webp', alt: 'Illustrative patient completing a supervised cardiac stress test with a healthcare team', name: 'Cardio-Pulmonary Rehabilitation', category: 'Cardio & Respiratory', description: 'Supervised activity is adapted to individual needs to support endurance and daily function.' },
  { src: '/gallery-assets/hand-rehabilitation.webp', alt: 'Illustrative physiotherapist providing focused hand rehabilitation in a clinic', name: 'Hand Rehabilitation', category: 'Rehabilitation', description: 'Focused mobility and strengthening exercises can support hand function in daily tasks.' },
  { src: '/gallery-assets/sports-injury-rehabilitation.webp', alt: 'Illustrative athletic trainer applying supportive tape to an athlete’s knee', name: 'Sports Injury Rehabilitation', category: 'Sports & Movement', description: 'Progressive rehabilitation supports strength, movement confidence and a considered return to activity.' },
  { src: '/gallery-assets/geriatric-rehabilitation.webp', alt: 'Illustrative caregiver assisting an older adult with gentle stretching exercises', name: 'Geriatric Rehabilitation', category: 'Rehabilitation', description: 'Personalized balance and mobility practice supports independence with everyday movement.' },
  { src: '/gallery-assets/womens-health.webp', alt: 'Illustrative physiotherapist guiding a woman through therapeutic exercise', name: "Women's Health", category: "Women's Health", description: 'Respectful, individualized physiotherapy for women’s health and postnatal rehabilitation needs.' },
  { src: '/gallery-assets/musculoskeletal-rehabilitation.webp', alt: 'Illustrative clinician guiding a patient through a shoulder mobility exercise', name: 'Musculoskeletal Rehabilitation', category: 'Sports & Movement', description: 'Targeted movement and strengthening address shoulder, knee and hip concerns.' },
  { src: '/gallery-assets/pediatric-rehabilitation.webp', alt: 'Illustrative child using therapy putty for a fine-motor rehabilitation activity', name: 'Pediatric Rehabilitation', category: 'Rehabilitation', description: 'Play-based movement activities are tailored to a child’s developmental needs.' },
  { src: '/gallery-assets/respiratory-physiotherapy.webp', alt: 'Illustrative healthcare professional assisting a patient with oxygen-mask respiratory therapy', name: 'Respiratory Physiotherapy', category: 'Cardio & Respiratory', description: 'Breathing exercises and chest physiotherapy approaches are selected following assessment.' },
];

export const config = {
  api: (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, ''),
  phone: '8508753336',
  phoneSecondary: '8248935735',
  email: 'vishalphysioclinic@gmail.com',
  address: 'Kamalalayam South Bank, Thiruvarur – 610001, Tamil Nadu, India.',
  maps: 'https://www.google.com/maps/search/?api=1&query=Kamalalayam%20South%20Bank%2C%20Thiruvarur%20610001%2C%20Tamil%20Nadu%2C%20India',
};
