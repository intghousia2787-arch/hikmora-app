import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  Copy,
  Crown,
  HeartHandshake,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import { useCompanion } from '../lib/companionContext';
import type { CompanionLang } from '../lib/companionI18n';

export type PlanId = 'free' | 'family_plus' | 'shop_partner';
type BillingCycle = 'monthly' | 'annual';

const INTEREST_STORAGE_KEY = 'qalbi_plus_interest_v1';

interface SavedInterest {
  planId: PlanId;
  billing: BillingCycle;
  name: string;
  contact: string;
  note: string;
  savedAt: string;
}

interface PlansCopy {
  title: string;
  subtitle: string;
  monthly: string;
  annual: string;
  saveTag: string;
  popularLabel: string;
  perMonth: string;
  billedYearly: string;
  freeForever: string;
  currentPlan: string;
  reserveBtn: string;
  partnerBtn: string;
  formTitle: string;
  formSub: string;
  nameLabel: string;
  namePlaceholder: string;
  contactLabel: string;
  contactPlaceholder: string;
  noteLabel: string;
  notePlaceholder: string;
  submitBtn: string;
  backBtn: string;
  confirmedTitle: string;
  confirmedBody: string;
  copySummary: string;
  copiedMsg: string;
  changePlan: string;
  honestNotice: string;
  plans: Array<{
    id: PlanId;
    name: string;
    tagline: string;
    monthlyPrice: string;
    annualPrice: string;
    annualTotal: string;
    features: string[];
  }>;
}

const PLANS_I18N: Record<CompanionLang, PlansCopy> = {
  en: {
    title: 'Qalbi Plus',
    subtitle: 'Core faith & Chittoor directory features stay free forever. Upgrade only when your family or shop wants more.',
    monthly: 'Monthly',
    annual: 'Annual',
    saveTag: 'Save 33%',
    popularLabel: 'Most Loved',
    perMonth: '/month',
    billedYearly: 'billed yearly',
    freeForever: 'Free forever',
    currentPlan: 'Included Free',
    reserveBtn: 'Reserve Early Access',
    partnerBtn: 'Request Partner Spot',
    formTitle: 'Reserve {plan}',
    formSub: 'No payment is taken today. Leave your details and we will reach out first when billing opens.',
    nameLabel: 'Your Name',
    namePlaceholder: 'e.g., Ayesha / Ibrahim Traders',
    contactLabel: 'WhatsApp or Email',
    contactPlaceholder: '+91 98xxx xxxxx or email',
    noteLabel: 'Optional note',
    notePlaceholder: 'Family size or shop category in Chittoor',
    submitBtn: 'Save Early Access Request',
    backBtn: 'Back to Plans',
    confirmedTitle: 'JazakAllah Khair — Spot Reserved',
    confirmedBody: 'We saved your interest for {plan}. You will not be charged until you personally confirm once Qalbi Plus launches.',
    copySummary: 'Copy Request Details',
    copiedMsg: 'Request summary copied!',
    changePlan: 'Switch Plan',
    honestNotice: 'Transparent pricing · No hidden fees · Cancel anytime once launched.',
    plans: [
      {
        id: 'free',
        name: 'Essential Free',
        tagline: 'Everything a calm daily routine needs.',
        monthlyPrice: '₹0',
        annualPrice: '₹0',
        annualTotal: '',
        features: [
          'Habibi companion, daily streaks & Barakah quests',
          'Offline Quran, Duas & Prayer Pause overlays',
          'Browse Chittoor Khidmat Hub & 1-tap Call/Maps',
          'Daily AI Tutor starter questions in 4 languages',
        ],
      },
      {
        id: 'family_plus',
        name: 'Family Plus',
        tagline: 'Built for growing students & peaceful homes.',
        monthlyPrice: '₹149',
        annualPrice: '₹99',
        annualTotal: '₹1,188/yr',
        features: [
          'Unlimited AI Tutor & photo homework checker',
          'Multi-child family sync & live safety alerts',
          'Offline Qari audio packs & study planners',
          'Exclusive Habibi seasonal outfits & themes',
        ],
      },
      {
        id: 'shop_partner',
        name: 'Khidmat Partner',
        tagline: 'Stand out honestly across Chittoor.',
        monthlyPrice: '₹299',
        annualPrice: '₹199',
        annualTotal: '₹2,388/yr',
        features: [
          'Verified Partner badge inside Khidmat Hub',
          'Featured placement at the top of your category',
          'Appointment requests & WhatsApp inquiry highlights',
          'Ramadan, Eid & seasonal neighborhood spotlights',
        ],
      },
    ],
  },
  te: {
    title: 'Qalbi Plus',
    subtitle: 'ప్రధాన భక్తి & చిత్తూరు డైరెక్టరీ ఫీచర్లు ఎప్పటికీ ఉచితం. మీ కుటుంబానికి లేదా షాప్‌కు అదనపు ఫీచర్లు కావాలనుకున్నప్పుడే అప్‌గ్రేడ్ చేయండి.',
    monthly: 'నెలవారీ',
    annual: 'వార్షిక',
    saveTag: '33% ఆదా',
    popularLabel: 'అత్యంత ఆదరణ పొందినది',
    perMonth: '/నెల',
    billedYearly: 'ఏడాదికి బిల్',
    freeForever: 'ఎప్పటికీ ఉచితం',
    currentPlan: 'ఉచితంగా అందుబాటులో',
    reserveBtn: 'ఎర్లీ యాక్సెస్ రిజర్వ్ చేయండి',
    partnerBtn: 'పార్ట్‌నర్ స్పాట్ అడగండి',
    formTitle: '{plan} రిజర్వ్ చేయండి',
    formSub: 'ఈరోజు ఎలాంటి డబ్బు తీసుకోబడదు. బిల్లింగ్ మొదలైనప్పుడు మొదటగా మీకు తెలియజేస్తాము.',
    nameLabel: 'మీ పేరు',
    namePlaceholder: 'ఉదా., ఆయేషా / ఇబ్రహీం ట్రేడర్స్',
    contactLabel: 'వాట్సాప్ లేదా ఈమెయిల్',
    contactPlaceholder: '+91 98xxx xxxxx లేదా email',
    noteLabel: 'అదనపు గమనిక',
    notePlaceholder: 'కుటుంబ సభ్యుల సంఖ్య లేదా షాప్ రకం',
    submitBtn: 'అభ్యర్థనను సేవ్ చేయండి',
    backBtn: 'ప్లాన్‌లకు తిరిగి వెళ్లండి',
    confirmedTitle: 'జజాకల్లాహ్ ఖైర్ — స్పాట్ రిజర్వ్ అయింది',
    confirmedBody: '{plan} కోసం మీ ఆసక్తిని సేవ్ చేశాము. లాంచ్ అయిన తర్వాత మీరు నిర్ధారించే వరకు ఎలాంటి చార్జీ ఉండదు.',
    copySummary: 'వివరాలను కాపీ చేయండి',
    copiedMsg: 'వివరాలు కాపీ చేయబడ్డాయి!',
    changePlan: 'ప్లాన్ మార్చండి',
    honestNotice: 'పారదర్శక ధరలు · దాచిన చార్జీలు లేవు · ఎప్పుడైనా రద్దు చేసుకోవచ్చు.',
    plans: [
      {
        id: 'free',
        name: 'Essential Free',
        tagline: 'రోజువారీ ప్రశాంత దినచర్యకు కావాల్సినదంతా.',
        monthlyPrice: '₹0',
        annualPrice: '₹0',
        annualTotal: '',
        features: [
          'Habibi సహచరుడు, డైలీ స్ట్రీక్స్ & బరకత్ క్విస్ట్‌లు',
          'ఆఫ్‌లైన్ ఖురాన్, దుఆలు & ప్రార్థన విరామం',
          'చిత్తూరు Khidmat Hub & 1-ట్యాప్ కాల్/మ్యాప్స్',
          '4 భాషల్లో రోజువారీ AI ట్యూటర్ ప్రారంభ ప్రశ్నలు',
        ],
      },
      {
        id: 'family_plus',
        name: 'Family Plus',
        tagline: 'పిల్లల చదువు & ప్రశాంత కుటుంబం కోసం.',
        monthlyPrice: '₹149',
        annualPrice: '₹99',
        annualTotal: '₹1,188/yr',
        features: [
          'అపరిమిత AI ట్యూటర్ & ఫోటో హోమ్‌వర్క్ చెకర్',
          'మల్టీ-చైల్డ్ ఫ్యామిలీ సింక్ & లైవ్ సేఫ్టీ అలర్ట్స్',
          'ఆఫ్‌లైన్ ఖారి ఆడియో ప్యాక్‌లు & స్టడీ ప్లానర్లు',
          'ప్రత్యేక Habibi సీజనల్ థీమ్స్',
        ],
      },
      {
        id: 'shop_partner',
        name: 'Khidmat Partner',
        tagline: 'చిత్తూరులో మీ వ్యాపారానికి నమ్మకమైన గుర్తింపు.',
        monthlyPrice: '₹299',
        annualPrice: '₹199',
        annualTotal: '₹2,388/yr',
        features: [
          'Khidmat Hub లో వెరిఫైడ్ పార్ట్‌నర్ బ్యాడ్జ్',
          'మీ కేటగిరీలో పైభాగంలో ప్రత్యేక స్థానం',
          'అపాయింట్‌మెంట్ & వాట్సాప్ ఎంక్వైరీ హైలైట్స్',
          'రంజాన్, ఈద్ & సీజనల్ స్పాట్‌లైట్‌లు',
        ],
      },
    ],
  },
  ur: {
    title: 'Qalbi Plus',
    subtitle: 'بنیادی عبادات اور چتور ڈائریکٹری ہمیشہ مفت رہیں گی۔ مزید سہولیات کی ضرورت پر ہی اپ گریڈ کریں۔',
    monthly: 'ماہانہ',
    annual: 'سالانہ',
    saveTag: '33% بچت',
    popularLabel: 'سب سے پسندیدہ',
    perMonth: '/ماہ',
    billedYearly: 'سالانہ بل',
    freeForever: 'ہمیشہ مفت',
    currentPlan: 'مفت شامل ہے',
    reserveBtn: 'ابتدائی رسائی محفوظ کریں',
    partnerBtn: 'پارٹنر جگہ کی درخواست کریں',
    formTitle: '{plan} محفوظ کریں',
    formSub: 'آج کوئی رقم نہیں لی جا رہی۔ بلنگ شروع ہونے پر ہم سب سے پہلے آپ سے رابطہ کریں گے۔',
    nameLabel: 'آپ کا نام',
    namePlaceholder: 'مثلاً عائشہ / ابراہیم ٹریڈرز',
    contactLabel: 'واٹس ایپ یا ای میل',
    contactPlaceholder: '+91 98xxx xxxxx یا ای میل',
    noteLabel: 'اختیاری نوٹ',
    notePlaceholder: 'گھر کے افراد یا دکان کی قسم',
    submitBtn: 'درخواست محفوظ کریں',
    backBtn: 'پلانز پر واپس جائیں',
    confirmedTitle: 'جزاک اللہ خیر — جگہ محفوظ ہو گئی',
    confirmedBody: 'ہم نے {plan} کے لیے آپ کی دلچسپی محفوظ کر لی ہے۔ لانچ کے بعد آپ کی تصدیق کے بغیر کوئی چارج نہیں ہوگا۔',
    copySummary: 'تفصیل کاپی کریں',
    copiedMsg: 'تفصیل کاپی ہو گئی!',
    changePlan: 'پلان بدلیں',
    honestNotice: 'شفاف قیمتیں · کوئی خفیہ فیس نہیں · جب چاہیں منسوخ کریں۔',
    plans: [
      {
        id: 'free',
        name: 'Essential Free',
        tagline: 'پرسکون روزمرہ معمول کے لیے سب کچھ۔',
        monthlyPrice: '₹0',
        annualPrice: '₹0',
        annualTotal: '',
        features: [
          'Habibi ساتھی، ڈیلی اسٹریک اور برکت کوئسٹ',
          'آف لائن قرآن، دعائیں اور نماز وقفہ',
          'چتور Khidmat Hub اور 1-ٹیپ کال/میپس',
          '4 زبانوں میں روزانہ AI ٹیوٹر کے بنیادی سوالات',
        ],
      },
      {
        id: 'family_plus',
        name: 'Family Plus',
        tagline: 'بڑھتے طلبہ اور پرسکون گھروں کے لیے۔',
        monthlyPrice: '₹149',
        annualPrice: '₹99',
        annualTotal: '₹1,188/yr',
        features: [
          'لامحدود AI ٹیوٹر اور فوٹو ہوم ورک چیکر',
          'متعدد بچوں کی فیملی سنک اور لائیو سیفٹی الرٹس',
          'آف لائن قاری آڈیو پیکس اور اسٹڈی پلانرز',
          'خصوصی Habibi موسمی تھیمز اور انداز',
        ],
      },
      {
        id: 'shop_partner',
        name: 'Khidmat Partner',
        tagline: 'چتور بھر میں بااعتماد پہچان بنائیں۔',
        monthlyPrice: '₹299',
        annualPrice: '₹199',
        annualTotal: '₹2,388/yr',
        features: [
          'Khidmat Hub میں تصدیق شدہ پارٹنر بیج',
          'اپنی کیٹیگری میں سب سے اوپر نمایاں جگہ',
          'اپائنٹمنٹ اور واٹس ایپ رابطوں کو ترجیح',
          'رمضان، عید اور خاص مقامی جھلکیاں',
        ],
      },
    ],
  },
  hi: {
    title: 'Qalbi Plus',
    subtitle: 'मुख्य इबादत और चित्तूर डायरेक्टरी हमेशा मुफ़्त रहेंगी। ज़्यादा सुविधाओं के लिए ही अपग्रेड करें।',
    monthly: 'मासिक',
    annual: 'वार्षिक',
    saveTag: '33% बचत',
    popularLabel: 'सबसे पसंदीदा',
    perMonth: '/माह',
    billedYearly: 'सालाना बिल',
    freeForever: 'हमेशा मुफ़्त',
    currentPlan: 'मुफ़्त शामिल है',
    reserveBtn: 'अर्ली एक्सेस रिज़र्व करें',
    partnerBtn: 'पार्टनर स्पॉट माँगें',
    formTitle: '{plan} रिज़र्व करें',
    formSub: 'आज कोई भुगतान नहीं लिया जाता। बिलिंग शुरू होने पर हम सबसे पहले आपसे संपर्क करेंगे।',
    nameLabel: 'आपका नाम',
    namePlaceholder: 'जैसे आयशा / इब्राहिम ट्रेडर्स',
    contactLabel: 'व्हाट्सऐप या ईमेल',
    contactPlaceholder: '+91 98xxx xxxxx या ईमेल',
    noteLabel: 'वैकल्पिक टिप्पणी',
    notePlaceholder: 'परिवार या चित्तूर में दुकान की श्रेणी',
    submitBtn: 'अनुरोध सहेजें',
    backBtn: 'प्लान्स पर वापस जाएँ',
    confirmedTitle: 'जज़ाकल्लाह ख़ैर — स्थान सुरक्षित',
    confirmedBody: '{plan} के लिए आपकी रुचि सहेजी गई है। लॉन्च के बाद आपकी पुष्टि के बिना कोई शुल्क नहीं लगेगा।',
    copySummary: 'विवरण कॉपी करें',
    copiedMsg: 'विवरण कॉपी हो गया!',
    changePlan: 'प्लान बदलें',
    honestNotice: 'पारदर्शी कीमतें · कोई छुपा शुल्क नहीं · लॉन्च के बाद कभी भी रद्द करें।',
    plans: [
      {
        id: 'free',
        name: 'Essential Free',
        tagline: 'शांत दैनिक दिनचर्या के लिए सब कुछ।',
        monthlyPrice: '₹0',
        annualPrice: '₹0',
        annualTotal: '',
        features: [
          'Habibi साथी, डेली स्ट्रीक और बरकत क्वेस्ट',
          'ऑफ़लाइन क़ुरआन, दुआएँ और प्रार्थना विराम',
          'चित्तूर Khidmat Hub और 1-टैप कॉल/मैप्स',
          '4 भाषाओं में दैनिक AI ट्यूटर शुरुआती प्रश्न',
        ],
      },
      {
        id: 'family_plus',
        name: 'Family Plus',
        tagline: 'बढ़ते विद्यार्थियों और शांत घरों के लिए।',
        monthlyPrice: '₹149',
        annualPrice: '₹99',
        annualTotal: '₹1,188/yr',
        features: [
          'असीमित AI ट्यूटर और फ़ोटो होमवर्क चेकर',
          'मल्टी-चाइल्ड फ़ैमिली सिंक और लाइव सुरक्षा अलर्ट',
          'ऑफ़लाइन क़ारी ऑडियो पैक और स्टडी प्लानर',
          'विशेष Habibi मौसमी थीम्स',
        ],
      },
      {
        id: 'shop_partner',
        name: 'Khidmat Partner',
        tagline: 'चित्तूर भर में भरोसेमंद पहचान बनाएँ।',
        monthlyPrice: '₹299',
        annualPrice: '₹199',
        annualTotal: '₹2,388/yr',
        features: [
          'Khidmat Hub में सत्यापित पार्टनर बैज',
          'अपनी श्रेणी में शीर्ष पर प्रमुख स्थान',
          'अपॉइंटमेंट और व्हाट्सऐप पूछताछ हाइलाइट्स',
          'रमज़ान, ईद और विशेष स्थानीय स्पॉटलाइट',
        ],
      },
    ],
  },
};

function readSavedInterest(): SavedInterest | null {
  try {
    const raw = localStorage.getItem(INTEREST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedInterest>;
    if (
      (parsed.planId === 'free' || parsed.planId === 'family_plus' || parsed.planId === 'shop_partner') &&
      (parsed.billing === 'monthly' || parsed.billing === 'annual') &&
      typeof parsed.name === 'string' &&
      typeof parsed.contact === 'string'
    ) {
      return {
        planId: parsed.planId,
        billing: parsed.billing,
        name: parsed.name,
        contact: parsed.contact,
        note: typeof parsed.note === 'string' ? parsed.note : '',
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

interface MembershipModalProps {
  open: boolean;
  initialPlan?: PlanId | null;
  onClose: () => void;
}

export const MembershipModal: React.FC<MembershipModalProps> = ({
  open,
  initialPlan = null,
  onClose,
}) => {
  const { language, showToast } = useCompanion();
  const copy = PLANS_I18N[language] ?? PLANS_I18N.en;
  const isRtl = language === 'ur';

  const [billing, setBilling] = useState<BillingCycle>('annual');
  const [selectedPlan, setSelectedPlan] = useState<PlanId | null>(initialPlan);
  const [savedInterest, setSavedInterest] = useState<SavedInterest | null>(() =>
    readSavedInterest(),
  );
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const saved = readSavedInterest();
    setSavedInterest(saved);
    if (initialPlan && initialPlan !== 'free') {
      setSelectedPlan(initialPlan);
    } else {
      setSelectedPlan(null);
    }
    if (saved) {
      setBilling(saved.billing);
      setName(saved.name);
      setContact(saved.contact);
      setNote(saved.note);
    }
  }, [open, initialPlan]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const activePlanObj =
    copy.plans.find((p) => p.id === (selectedPlan ?? savedInterest?.planId)) ??
    copy.plans[1];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan || !name.trim() || !contact.trim()) return;
    const record: SavedInterest = {
      planId: selectedPlan,
      billing,
      name: name.trim().slice(0, 80),
      contact: contact.trim().slice(0, 120),
      note: note.trim().slice(0, 200),
      savedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(INTEREST_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage errors
    }
    setSavedInterest(record);
    setSelectedPlan(null);
    showToast(copy.confirmedTitle);
  };

  const handleCopy = async () => {
    if (!savedInterest) return;
    const planLabel = copy.plans.find((p) => p.id === savedInterest.planId)?.name ?? savedInterest.planId;
    const text = `Qalbi Plus Request\nPlan: ${planLabel} (${savedInterest.billing})\nName: ${savedInterest.name}\nContact: ${savedInterest.contact}${savedInterest.note ? `\nNote: ${savedInterest.note}` : ''}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      showToast(copy.copiedMsg);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(copy.copiedMsg);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qalbi-plus-title"
          dir={isRtl ? 'rtl' : 'ltr'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#041F1E]/75 backdrop-blur-sm overflow-y-auto"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-5xl rounded-[28px] bg-[#FAF8F5] dark:bg-[#042F2E] text-[#1C1917] dark:text-[#F8FAFC] border border-amber-500/30 shadow-2xl p-5 sm:p-8 my-auto max-h-[calc(100vh-2rem)] overflow-y-auto"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className={`absolute top-4 ${isRtl ? 'left-4' : 'right-4'} w-10 h-10 rounded-full flex items-center justify-center text-stone-500 dark:text-emerald-200 hover:bg-stone-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer`}
            >
              <X className="w-5 h-5" />
            </button>

            <div className="max-w-2xl mx-auto text-center mb-6 sm:mb-8">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#065F46] text-amber-300 mb-3 shadow-md">
                <Crown className="w-6 h-6" />
              </div>
              <h2
                id="qalbi-plus-title"
                className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#1C1917] dark:text-amber-50 [text-wrap:balance]"
              >
                {copy.title}
              </h2>
              <p className="text-sm sm:text-base text-stone-600 dark:text-emerald-100/85 mt-2 leading-relaxed">
                {copy.subtitle}
              </p>

              {/* Billing Cycle Toggle */}
              {!selectedPlan && !savedInterest && (
                <div className="mt-5 inline-flex items-center gap-1 p-1 rounded-xl bg-stone-200/75 dark:bg-white/10">
                  <button
                    type="button"
                    onClick={() => setBilling('monthly')}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[38px] ${
                      billing === 'monthly'
                        ? 'bg-white dark:bg-[#065F46] text-stone-900 dark:text-white shadow-sm'
                        : 'text-stone-600 dark:text-emerald-100/80 hover:text-stone-900 dark:hover:text-white'
                    }`}
                  >
                    {copy.monthly}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBilling('annual')}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[38px] ${
                      billing === 'annual'
                        ? 'bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 shadow-sm'
                        : 'text-stone-600 dark:text-emerald-100/80 hover:text-stone-900 dark:hover:text-white'
                    }`}
                  >
                    {copy.annual} · {copy.saveTag}
                  </button>
                </div>
              )}
            </div>

            {selectedPlan ? (
              <form
                onSubmit={handleSubmit}
                className="max-w-lg mx-auto qalbi-sand-card rounded-3xl p-6 space-y-4"
              >
                <div className="space-y-1">
                  <h3 className="font-display text-2xl font-semibold text-[#1C1917] dark:text-amber-50">
                    {copy.formTitle.replace('{plan}', activePlanObj.name)}
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-600 dark:text-emerald-100/80 leading-relaxed">
                    {copy.formSub}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="plus-name"
                    className="block text-xs font-semibold text-stone-700 dark:text-emerald-100 mb-1"
                  >
                    {copy.nameLabel}
                  </label>
                  <input
                    id="plus-name"
                    type="text"
                    required
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={copy.namePlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#042F2E] border border-stone-300 dark:border-emerald-700 text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#065F46]/40"
                  />
                </div>

                <div>
                  <label
                    htmlFor="plus-contact"
                    className="block text-xs font-semibold text-stone-700 dark:text-emerald-100 mb-1"
                  >
                    {copy.contactLabel}
                  </label>
                  <input
                    id="plus-contact"
                    type="text"
                    required
                    maxLength={120}
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder={copy.contactPlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#042F2E] border border-stone-300 dark:border-emerald-700 text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#065F46]/40"
                  />
                </div>

                <div>
                  <label
                    htmlFor="plus-note"
                    className="block text-xs font-semibold text-stone-700 dark:text-emerald-100 mb-1"
                  >
                    {copy.noteLabel}
                  </label>
                  <textarea
                    id="plus-note"
                    rows={2}
                    maxLength={200}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={copy.notePlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#042F2E] border border-stone-300 dark:border-emerald-700 text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#065F46]/40 resize-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  <button
                    type="submit"
                    className="flex-1 min-w-[180px] py-3 px-5 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:hover:bg-amber-400 text-white dark:text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {copy.submitBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPlan(null)}
                    className="py-3 px-4 rounded-xl border border-stone-300 dark:border-emerald-700 text-sm font-medium text-stone-700 dark:text-emerald-100 hover:bg-stone-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
                  >
                    {copy.backBtn}
                  </button>
                </div>
              </form>
            ) : savedInterest ? (
              <div className="max-w-lg mx-auto qalbi-sand-card rounded-3xl p-6 text-center space-y-4">
                <CheckCircle2 className="w-11 h-11 text-[#065F46] dark:text-amber-300 mx-auto" />
                <div className="space-y-1.5">
                  <h3 className="font-display text-2xl font-semibold text-[#1C1917] dark:text-amber-50">
                    {copy.confirmedTitle}
                  </h3>
                  <p className="text-sm text-stone-700 dark:text-emerald-100/90 leading-relaxed">
                    {copy.confirmedBody.replace('{plan}', activePlanObj.name)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#065F46] text-white text-sm font-semibold hover:bg-emerald-900 transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? copy.copiedMsg : copy.copySummary}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSavedInterest(null);
                      try {
                        localStorage.removeItem(INTEREST_STORAGE_KEY);
                      } catch {
                        // Ignore
                      }
                    }}
                    className="px-4 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-700 text-sm font-medium text-stone-700 dark:text-emerald-100 hover:bg-stone-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
                  >
                    {copy.changePlan}
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
                {copy.plans.map((plan) => {
                  const isFeatured = plan.id === 'family_plus';
                  const isPartner = plan.id === 'shop_partner';
                  const price = billing === 'annual' ? plan.annualPrice : plan.monthlyPrice;
                  return (
                    <div
                      key={plan.id}
                      className={`rounded-3xl p-6 flex flex-col justify-between transition-transform duration-200 ${
                        isFeatured
                          ? 'bg-[#065F46] text-white border border-amber-300/60 shadow-xl md:-translate-y-1'
                          : isPartner
                            ? 'qalbi-sand-card border border-[#D97706]/35'
                            : 'bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-emerald-700/70'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                              isFeatured
                                ? 'bg-amber-400/20 text-amber-300'
                                : isPartner
                                  ? 'bg-[#D97706]/15 text-[#B45309] dark:text-amber-300'
                                  : 'bg-emerald-900/8 dark:bg-white/10 text-[#065F46] dark:text-amber-200'
                            }`}
                          >
                            {isFeatured ? (
                              <ShieldCheck className="w-5 h-5" />
                            ) : isPartner ? (
                              <Store className="w-5 h-5" />
                            ) : (
                              <HeartHandshake className="w-5 h-5" />
                            )}
                          </div>
                          {isFeatured && (
                            <span className="text-[11px] font-semibold text-amber-200 tracking-wide">
                              {copy.popularLabel}
                            </span>
                          )}
                        </div>

                        <h3
                          className={`font-display text-2xl font-semibold ${
                            isFeatured ? 'text-white' : 'text-[#1C1917] dark:text-amber-50'
                          }`}
                        >
                          {plan.name}
                        </h3>
                        <p
                          className={`text-xs sm:text-sm mt-1 leading-relaxed ${
                            isFeatured
                              ? 'text-emerald-100/90'
                              : 'text-stone-600 dark:text-emerald-100/80'
                          }`}
                        >
                          {plan.tagline}
                        </p>

                        <div className="mt-5 pb-4 border-b border-current/12 tabular-nums">
                          <div className="flex items-baseline gap-1.5">
                            <span
                              className={`font-display text-3xl sm:text-4xl font-bold ${
                                isFeatured ? 'text-amber-300' : 'text-[#065F46] dark:text-amber-300'
                              }`}
                            >
                              {price}
                            </span>
                            {plan.id !== 'free' && (
                              <span
                                className={`text-xs font-medium ${
                                  isFeatured ? 'text-emerald-100/80' : 'text-stone-500 dark:text-emerald-200/75'
                                }`}
                              >
                                {copy.perMonth}
                              </span>
                            )}
                          </div>
                          <p
                            className={`text-[11px] mt-1 ${
                              isFeatured ? 'text-emerald-100/80' : 'text-stone-500 dark:text-emerald-200/75'
                            }`}
                          >
                            {plan.id === 'free'
                              ? copy.freeForever
                              : billing === 'annual'
                                ? `${plan.annualTotal} · ${copy.billedYearly}`
                                : copy.monthly}
                          </p>
                        </div>

                        <ul className="mt-4 space-y-2.5 text-xs sm:text-sm">
                          {plan.features.map((feat) => (
                            <li key={feat} className="flex items-start gap-2.5">
                              <Check
                                className={`w-4 h-4 shrink-0 mt-0.5 ${
                                  isFeatured
                                    ? 'text-amber-300'
                                    : isPartner
                                      ? 'text-[#B45309] dark:text-amber-300'
                                      : 'text-[#065F46] dark:text-emerald-300'
                                }`}
                              />
                              <span
                                className={
                                  isFeatured
                                    ? 'text-emerald-50/95'
                                    : 'text-stone-700 dark:text-emerald-50/90'
                                }
                              >
                                {feat}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-6 pt-2">
                        {plan.id === 'free' ? (
                          <button
                            type="button"
                            onClick={onClose}
                            className="w-full py-2.5 px-4 rounded-xl border border-stone-300 dark:border-emerald-700 text-sm font-semibold text-stone-700 dark:text-emerald-100 hover:bg-stone-100 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer min-h-[44px]"
                          >
                            {copy.currentPlan}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedPlan(plan.id)}
                            className={`w-full py-2.5 px-4 rounded-xl text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer min-h-[44px] ${
                              isFeatured
                                ? 'bg-[#D97706] hover:bg-amber-600 text-white shadow-md'
                                : 'bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:hover:bg-amber-400 text-white dark:text-slate-950'
                            }`}
                          >
                            {isPartner ? copy.partnerBtn : copy.reserveBtn}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <p className="text-center text-xs text-stone-500 dark:text-emerald-200/75 mt-6">
              {copy.honestNotice}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
