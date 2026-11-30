import { BusinessSector } from '../types';

export interface SectorConfig {
  id: BusinessSector;
  label: string;
  shortLabel: string;
  businessPlaceholder: string;
  partyLabel: string;
  dateLabel: string;
  dictatePlaceholder: string;
  demoAccount?: {
    email: string;
    password: string;
    businessName: string;
    highlight: string;
  };
  sampleChips: Array<{
    shortLabel: string;
    prompt: string;
  }>;
}

export const SECTORS: SectorConfig[] = [
  {
    id: 'kirana',
    label: 'Kirana & General Store',
    shortLabel: 'Kirana / Shop',
    businessPlaceholder: 'e.g., Mahalaxmi Kirana Store',
    partyLabel: 'Customer Name',
    dateLabel: 'Delivery Date (Optional)',
    dictatePlaceholder:
      "Dictate or type order... e.g. 'रमेश पाटील २ किलो साखर ९० रुपये उद्या डिलिव्हरी'",
    demoAccount: {
      email: 'demo@bolsaathi.app',
      password: 'demo1234',
      businessName: 'Mahalaxmi Kirana Store',
      highlight: 'Grocery & Udhaar bills',
    },
    sampleChips: [
      {
        shortLabel: 'Marathi Kirana: रमेश पाटील २ किलो साखर ९० रुपये उद्या डिलिव्हरी',
        prompt: 'रमेश पाटील यांच्या नावावर २ किलो साखर ९० रुपये उद्या डिलिव्हरी',
      },
      {
        shortLabel: 'Hinglish Grocery: Sharma ji 5kg atta ₹210, 1L tel ₹165 paid',
        prompt: 'Sharma ji 5 kg atta 210 rupees and 1 liter tel 165 rupees paid',
      },
      {
        shortLabel: 'Credit + Advance: Amol 10kg rice 650 advance 200 delivery 25 December',
        prompt: 'Amol 10 kg rice 650 advance 200 delivery 25 December',
      },
      {
        shortLabel: 'Confirm Open Draft: होय / Yes',
        prompt: 'Yes',
      },
      {
        shortLabel: 'Voice Query: Aaj ka total hisaab kitna hua?',
        prompt: 'Aaj ka total hisaab kitna hua?',
      },
    ],
  },
  {
    id: 'tailor',
    label: 'Tailor & Boutique',
    shortLabel: 'Tailor / Boutique',
    businessPlaceholder: 'e.g., Shree Ganesh Tailors & Boutique',
    partyLabel: 'Customer Name',
    dateLabel: 'Delivery Date',
    dictatePlaceholder:
      "Dictate or type tailoring order... e.g. 'Suresh 2 shirt 1500 advance 500 delivery 25 December'",
    demoAccount: {
      email: 'tailor.demo@bolsaathi.app',
      password: 'demo1234',
      businessName: 'Shree Ganesh Tailors & Boutique',
      highlight: 'Stitching, advance & due dates',
    },
    sampleChips: [
      {
        shortLabel: 'Stitching + Advance: Suresh 2 shirt 1500 advance five hundred delivery 25 December',
        prompt: 'Suresh 2 shirt 1500 advance five hundred delivery 25 December',
      },
      {
        shortLabel: 'Marathi Boutique: प्रियांका मोरे २ ब्लाउज शिलाई १२०० रुपये अ‍ॅडव्हान्स ५०० उद्या डिलिव्हरी',
        prompt: 'प्रियांका मोरे २ ब्लाउज शिलाई १२०० रुपये अ‍ॅडव्हान्स ५०० उद्या डिलिव्हरी',
      },
      {
        shortLabel: 'Alteration Paid: Sandip pant fitting 250 paid',
        prompt: 'Sandip pant fitting 250 rupees paid',
      },
      {
        shortLabel: 'Confirm Open Draft: होय / Yes',
        prompt: 'Yes',
      },
      {
        shortLabel: 'Voice Query: Aaj ka total hisaab kitna hua?',
        prompt: 'Aaj ka total hisaab kitna hua?',
      },
    ],
  },
  {
    id: 'clinic',
    label: 'Clinic & Medical Pharmacy',
    shortLabel: 'Clinic / Medical',
    businessPlaceholder: 'e.g., Sahyadri Clinic & Medicals',
    partyLabel: 'Patient Name',
    dateLabel: 'Follow-up / Report Date',
    dictatePlaceholder:
      "Dictate or type patient bill... e.g. 'Kadam 1 checkup 300 and blood test 450 advance 300'",
    demoAccount: {
      email: 'clinic.demo@bolsaathi.app',
      password: 'demo1234',
      businessName: 'Sahyadri Clinic & Medicals',
      highlight: 'Patients, lab fees & follow-ups',
    },
    sampleChips: [
      {
        shortLabel: 'OPD + Lab: Vitthal Kadam checkup 300 and CBC test 450 advance 300 delivery tomorrow',
        prompt: 'Vitthal Kadam checkup 300 and CBC test 450 advance 300 delivery tomorrow',
      },
      {
        shortLabel: 'Marathi Clinic: मनीषा सावंत ताप औषध कोर्स ४२० रुपये जमा',
        prompt: 'मनीषा सावंत ताप औषध कोर्स ४२० रुपये जमा',
      },
      {
        shortLabel: 'Physio Pending: Rahul 4 physiotherapy session 1600 advance 600',
        prompt: 'Rahul 4 physiotherapy session 1600 advance 600 pending',
      },
      {
        shortLabel: 'Confirm Open Draft: होय / Yes',
        prompt: 'Yes',
      },
      {
        shortLabel: 'Voice Query: Aaj ka total hisaab kitna hua?',
        prompt: 'Aaj ka total hisaab kitna hua?',
      },
    ],
  },
  {
    id: 'repair',
    label: 'Mobile, Electronics & Service Repair',
    shortLabel: 'Repair / Service',
    businessPlaceholder: 'e.g., Om Sai Mobile & Appliance Repair',
    partyLabel: 'Customer Name',
    dateLabel: 'Pickup / Delivery Date',
    dictatePlaceholder:
      "Dictate or type job order... e.g. 'Omkar screen replacement 2400 advance 1000 delivery tomorrow'",
    demoAccount: {
      email: 'repair.demo@bolsaathi.app',
      password: 'demo1234',
      businessName: 'Om Sai Mobile & Repair',
      highlight: 'Job cards, advance & pickups',
    },
    sampleChips: [
      {
        shortLabel: 'Repair Job: Omkar mobile screen replacement 2400 advance 1000 delivery tomorrow',
        prompt: 'Omkar mobile screen replacement 2400 advance 1000 delivery tomorrow',
      },
      {
        shortLabel: 'Marathi Service: अनिता पवार मिक्सर मोटर वाइंडिंग ५५० रुपये रोख',
        prompt: 'अनिता पवार मिक्सर मोटर वाइंडिंग ५५० रुपये रोख',
      },
      {
        shortLabel: 'Laptop Service: Nikhil laptop servicing 1200 and SSD 2000 advance 1200 delivery 25 December',
        prompt: 'Nikhil laptop servicing 1200 and SSD 2000 advance 1200 delivery 25 December',
      },
      {
        shortLabel: 'Confirm Open Draft: होय / Yes',
        prompt: 'Yes',
      },
      {
        shortLabel: 'Voice Query: Aaj ka total hisaab kitna hua?',
        prompt: 'Aaj ka total hisaab kitna hua?',
      },
    ],
  },
  {
    id: 'tiffin',
    label: 'Tiffin, Bakery & Catering',
    shortLabel: 'Tiffin / Bakery',
    businessPlaceholder: 'e.g., Annapurna Tiffin & Bakery',
    partyLabel: 'Customer Name',
    dateLabel: 'Delivery Date',
    dictatePlaceholder:
      "Dictate or type catering/tiffin order... e.g. 'Meena 2 kg cake 1200 advance 500 delivery tomorrow'",
    sampleChips: [
      {
        shortLabel: 'Bakery Order: Meena 2 kg cake 1200 advance 500 delivery tomorrow',
        prompt: 'Meena 2 kg cake 1200 advance 500 delivery tomorrow',
      },
      {
        shortLabel: 'Marathi Tiffin: संदेश कुलकर्णी मासिक डबा २६०० रुपये अ‍ॅडव्हान्स १०००',
        prompt: 'संदेश कुलकर्णी मासिक डबा २६०० रुपये अ‍ॅडव्हान्स १००० बाकी आहे',
      },
      {
        shortLabel: 'Snack Order: Rohan 10 plate samosa 200 paid',
        prompt: 'Rohan 10 plate samosa 200 rupees paid',
      },
      {
        shortLabel: 'Confirm Open Draft: होय / Yes',
        prompt: 'Yes',
      },
      {
        shortLabel: 'Voice Query: Aaj ka total hisaab kitna hua?',
        prompt: 'Aaj ka total hisaab kitna hua?',
      },
    ],
  },
];

export function normalizeSector(raw?: string | null): BusinessSector {
  const clean = (raw || '').trim().toLowerCase();
  if (clean === 'tailor' || clean === 'clinic' || clean === 'repair' || clean === 'tiffin') {
    return clean;
  }
  return 'kirana';
}

export function getSectorConfig(sector?: string | null): SectorConfig {
  const id = normalizeSector(sector);
  return SECTORS.find((s) => s.id === id) || SECTORS[0];
}
