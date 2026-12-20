import type { BazaarCategoryId, BazaarLanguage } from '../lib/bazaarTrustTypes';

export interface BazaarCopy {
  dir: 'ltr' | 'rtl';
  brand: string;
  backToHikmora: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  searchPlaceholder: string;
  clearSearch: string;
  allCategories: string;
  allAreas: string;
  areaFilterLabel: string;
  useMyLocation: string;
  locating: string;
  sortedNearest: string;
  locationDenied: string;
  locationUnsupported: string;
  navDirectory: string;
  navFeatured: string;
  navAdmin: string;
  shareDirectory: string;
  linkCopied: string;
  addShopCta: string;
  featuredBadge: string;
  verifiedLabel: string;
  openNow: string;
  closedNow: string;
  alwaysOpen: string;
  awaySuffix: string;
  fromTownCenter: string;
  hoursLabel: string;
  ownerLabel: string;
  servicesLabel: string;
  noReviewsYet: string;
  reviewsCount: (n: number) => string;
  resultsCount: (n: number) => string;
  showingFeaturedOnly: string;
  showAllListings: string;
  callNow: string;
  whatsappBook: string;
  directions: string;
  detailsAndReviews: string;
  loadingListings: string;
  emptyTitle: string;
  emptySubtitle: string;
  resetFilters: string;
  sponsorshipNote: string;
  whatsappMessage: (shopName: string) => string;
  shareMessage: string;
  categories: Record<BazaarCategoryId, string>;
  areas: Record<string, string>;
  form: {
    title: string;
    subtitle: string;
    businessName: string;
    businessNamePlaceholder: string;
    ownerName: string;
    ownerNamePlaceholder: string;
    category: string;
    phone: string;
    phonePlaceholder: string;
    phoneHint: string;
    area: string;
    landmark: string;
    landmarkPlaceholder: string;
    pincode: string;
    pincodePlaceholder: string;
    openingHours: string;
    openingHoursPlaceholder: string;
    services: string;
    servicesPlaceholder: string;
    description: string;
    descriptionPlaceholder: string;
    photoLabel: string;
    photoHint: string;
    removePhoto: string;
    sponsorInterestNote: string;
    submit: string;
    submitting: string;
    cancel: string;
    successTitle: string;
    successBody: string;
    addAnother: string;
    done: string;
    errors: {
      nameRequired: string;
      ownerRequired: string;
      phoneInvalid: string;
      areaRequired: string;
      landmarkRequired: string;
      pincodeInvalid: string;
      hoursRequired: string;
      descriptionRequired: string;
      photoTooLarge: string;
      saveFailed: string;
    };
  };
  detail: {
    about: string;
    address: string;
    reviewsHeading: string;
    writeReview: string;
    yourName: string;
    yourNamePlaceholder: string;
    yourRating: string;
    yourComment: string;
    yourCommentPlaceholder: string;
    postReview: string;
    posting: string;
    reviewSuccess: string;
    nameError: string;
    commentError: string;
    ratingError: string;
    close: string;
  };
  admin: {
    title: string;
    subtitle: string;
    lock: string;
    changePin: string;
    exportJson: string;
    tabPending: string;
    tabApproved: string;
    tabRejected: string;
    tabAll: string;
    statTotal: string;
    statPending: string;
    statApproved: string;
    statFeatured: string;
    approve: string;
    reject: string;
    feature: string;
    unfeature: string;
    verify: string;
    unverify: string;
    delete: string;
    confirmDelete: string;
    cancelDelete: string;
    emptyQueue: string;
    statusPending: string;
    statusApproved: string;
    statusRejected: string;
    submittedOn: string;
    launchTitle: string;
    launchSteps: Array<{ title: string; body: string }>;
    pinSetupTitle: string;
    pinSetupSubtitle: string;
    pinUnlockTitle: string;
    pinUnlockSubtitle: string;
    pinChangeTitle: string;
    pinChangeSubtitle: string;
    pinConfirmPrompt: string;
    pinMismatch: string;
    pinWrong: string;
    pinSaved: string;
    pinResetLink: string;
    pinResetConfirm: string;
    pinHintNote: string;
  };
}

export const BAZAAR_LANGUAGE_OPTIONS: Array<{
  code: BazaarLanguage;
  label: string;
}> = [
  { code: 'en', label: 'English' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'ur', label: 'اردو' },
  { code: 'hi', label: 'हिन्दी' },
];

export const BAZAAR_COPY: Record<BazaarLanguage, BazaarCopy> = {
  en: {
    dir: 'ltr',
    brand: 'Khidmat Hub',
    backToHikmora: 'Qalbi OS',
    heroEyebrow: 'Chittoor Local Community Directory',
    heroTitle: 'Trusted neighborhood shops and services, one tap away.',
    heroSubtitle:
      'Find verified barbers, auto drivers, halal meat shops, tailors, electricians, mechanics, clinics, and masjids near your street.',
    searchPlaceholder:
      'Search barber, auto driver, halal meat, mechanic, tailor...',
    clearSearch: 'Clear search',
    allCategories: 'All',
    allAreas: 'All Areas',
    areaFilterLabel: 'Area or pincode',
    useMyLocation: 'Use My Location',
    locating: 'Locating...',
    sortedNearest: 'Nearest first',
    locationDenied:
      'Location access was denied. Showing distances from Chittoor Town center.',
    locationUnsupported:
      'Location is unavailable on this browser. Showing Chittoor Town distances.',
    navDirectory: 'Directory',
    navFeatured: 'Featured',
    navAdmin: 'Admin',
    shareDirectory: 'Share',
    linkCopied: 'Directory link copied',
    addShopCta: 'Add Your Shop',
    featuredBadge: 'Featured Local Partner',
    verifiedLabel: 'Verified',
    openNow: 'Open now',
    closedNow: 'Closed',
    alwaysOpen: 'Open daily',
    awaySuffix: 'away',
    fromTownCenter: 'from town center',
    hoursLabel: 'Hours',
    ownerLabel: 'Owner',
    servicesLabel: 'Services',
    noReviewsYet: 'New',
    reviewsCount: (n) => (n === 1 ? '1 review' : `${n} reviews`),
    resultsCount: (n) =>
      n === 1 ? '1 verified listing' : `${n} listings found`,
    showingFeaturedOnly: 'Showing Featured Local Partners only',
    showAllListings: 'Show all',
    callNow: 'Call Now',
    whatsappBook: 'WhatsApp',
    directions: 'Directions',
    detailsAndReviews: 'Reviews',
    loadingListings: 'Loading local directory...',
    emptyTitle: 'No matching shops or services',
    emptySubtitle:
      'Try a different keyword, switch to All Areas, or add a trusted local shop yourself.',
    resetFilters: 'Reset filters',
    sponsorshipNote:
      'Own a local shop? Featured Local Partner slots start at ₹99–₹299/mo for top placement.',
    whatsappMessage: (shopName) =>
      `Assalamu Alaikum! I found ${shopName} on Khidmat Hub and would like to inquire or book a service.`,
    shareMessage:
      'Find trusted local barbers, auto drivers, halal meat shops, clinics, and masjids on Khidmat Hub:',
    categories: {
      barbers: 'Barbers & Salons',
      auto: 'Auto & Cabs',
      halal_food: 'Halal Meat & Food',
      grocery: 'Grocery / Kirana',
      electrician: 'Electrician & Plumber',
      mechanics: 'Mechanics',
      tailors: 'Tailors',
      medical: 'Medical / Clinics',
      masjids: 'Masjids & Prayer',
    },
    areas: {
      'Chittoor Town': 'Chittoor Town (517001)',
      'Bazaar Street': 'Bazaar Street (517001)',
      'Greams Pet': 'Greams Pet (517002)',
      'Kongareddy Palli': 'Kongareddy Palli (517001)',
      Kattamanchi: 'Kattamanchi (517001)',
    },
    form: {
      title: 'Add Your Shop or Service',
      subtitle:
        'Free 30-second listing. Our local admin reviews and approves submissions quickly.',
      businessName: 'Business or Service Name',
      businessNamePlaceholder: 'e.g., Noor Auto Service or Amina Tailors',
      ownerName: 'Owner or Provider Name',
      ownerNamePlaceholder: 'e.g., Mohammed Rafi',
      category: 'Category',
      phone: 'Phone / WhatsApp Number',
      phonePlaceholder: '10-digit mobile number',
      phoneHint: 'Used for direct Call Now and WhatsApp booking buttons.',
      area: 'Area / Locality',
      landmark: 'Street / Landmark',
      landmarkPlaceholder: 'e.g., Near Old Bus Stand, Opp. Jama Masjid',
      pincode: 'Pincode',
      pincodePlaceholder: '517001',
      openingHours: 'Opening Hours',
      openingHoursPlaceholder: 'e.g., 8:00 AM – 9:30 PM',
      services: 'Services Offered',
      servicesPlaceholder: 'e.g., Haircut, Beard Trim, Kids Cut (comma separated)',
      description: 'Short Description',
      descriptionPlaceholder:
        'Share what makes your shop helpful, honest, and easy to find.',
      photoLabel: 'Shop Photo (Optional)',
      photoHint: 'JPEG or PNG — automatically resized to keep the app fast.',
      removePhoto: 'Remove photo',
      sponsorInterestNote:
        'Want priority placement at the top? Ask the local admin about Featured Local Partner slots (₹99–₹299/mo).',
      submit: 'Submit for Approval',
      submitting: 'Saving...',
      cancel: 'Cancel',
      successTitle: 'Submission received',
      successBody:
        'Your shop has been saved as pending review. Once approved by the Khidmat Hub admin, neighbors can find and contact you immediately.',
      addAnother: 'Add Another Shop',
      done: 'Back to Directory',
      errors: {
        nameRequired: 'Please enter the business or service name.',
        ownerRequired: 'Please enter the owner or provider name.',
        phoneInvalid: 'Please enter a valid 10-digit Indian mobile number.',
        areaRequired: 'Please choose an area.',
        landmarkRequired: 'Please add a nearby street or landmark.',
        pincodeInvalid: 'Pincode must be 6 digits.',
        hoursRequired: 'Please enter opening hours.',
        descriptionRequired: 'Please write a short description (at least 10 characters).',
        photoTooLarge: 'Could not read that image. Please try another photo.',
        saveFailed: 'Could not save listing because browser storage is full.',
      },
    },
    detail: {
      about: 'About this service',
      address: 'Location',
      reviewsHeading: 'Community Reviews',
      writeReview: 'Leave a review',
      yourName: 'Your Name',
      yourNamePlaceholder: 'e.g., Salman',
      yourRating: 'Rating',
      yourComment: 'Your Experience',
      yourCommentPlaceholder: 'Was the service polite, fair, and on time?',
      postReview: 'Post Review',
      posting: 'Posting...',
      reviewSuccess: 'Thank you! Your review has been added.',
      nameError: 'Please enter your name.',
      commentError: 'Please share a brief comment.',
      ratingError: 'Please pick a star rating.',
      close: 'Close',
    },
    admin: {
      title: 'Admin Approval Console',
      subtitle:
        'Approve local submissions, verify trusted vendors, and manage Featured Local Partner slots (₹99–₹299/mo).',
      lock: 'Exit Admin',
      changePin: 'Change PIN',
      exportJson: 'Export JSON',
      tabPending: 'Pending',
      tabApproved: 'Approved',
      tabRejected: 'Rejected',
      tabAll: 'All',
      statTotal: 'Total',
      statPending: 'Pending',
      statApproved: 'Approved',
      statFeatured: 'Featured',
      approve: 'Approve',
      reject: 'Reject',
      feature: 'Mark Featured',
      unfeature: 'Remove Featured',
      verify: 'Verify',
      unverify: 'Unverify',
      delete: 'Delete',
      confirmDelete: 'Confirm Delete',
      cancelDelete: 'Cancel',
      emptyQueue: 'No listings in this queue right now.',
      statusPending: 'Pending',
      statusApproved: 'Approved',
      statusRejected: 'Rejected',
      submittedOn: 'Added',
      launchTitle: '1-Week Local Launch Checklist',
      launchSteps: [
        {
          title: '1. Publish & Save Link',
          body: 'Deploy your app and bookmark the direct Khidmat Hub link using the Share button above.',
        },
        {
          title: '2. Walk & List 25 Vendors First',
          body: 'Visit nearby barbers, auto stands, meat shops, and tailors. Add their photo, hours, and WhatsApp number for free.',
        },
        {
          title: '3. Share in Local WhatsApp Groups',
          body: 'Post one clean link in 2–3 neighborhood WhatsApp groups so customers and shop owners start using it immediately.',
        },
      ],
      pinSetupTitle: 'Create Admin PIN',
      pinSetupSubtitle:
        'Choose a 4-digit PIN to protect listing approvals on this device.',
      pinUnlockTitle: 'Admin Mode',
      pinUnlockSubtitle: 'Enter your 4-digit owner PIN to manage listings.',
      pinChangeTitle: 'Set New Admin PIN',
      pinChangeSubtitle: 'Enter a new 4-digit owner PIN.',
      pinConfirmPrompt: 'Re-enter the same 4 digits to confirm.',
      pinMismatch: 'PINs did not match. Please try again.',
      pinWrong: 'Incorrect 4-digit PIN. Please try again.',
      pinSaved: 'Admin PIN updated.',
      pinResetLink: 'Forgot PIN?',
      pinResetConfirm: 'Reset PIN',
      pinHintNote: 'Stored securely as a SHA-256 hash on this device.',
    },
  },
  te: {
    dir: 'ltr',
    brand: 'Khidmat Hub',
    backToHikmora: 'Qalbi OS',
    heroEyebrow: 'చిత్తూరు స్థానిక సమాజ డైరెక్టరీ',
    heroTitle: 'నమ్మకమైన స్థానిక దుకాణాలు మరియు సేవలు, ఒక్క ట్యాప్‌లో.',
    heroSubtitle:
      'మీ వీధి సమీపంలో ధృవీకరించిన బార్బర్లు, ఆటో డ్రైవర్లు, హలాల్ మాంసం దుకాణాలు, టైలర్లు, ఎలక్ట్రీషియన్లు, మెకానిక్‌లు, క్లినిక్‌లు మరియు మసీదులను కనుగొనండి.',
    searchPlaceholder:
      'బార్బర్, ఆటో డ్రైవర్, హలాల్ మాంసం, మెకానిక్, టైలర్ వెతకండి...',
    clearSearch: 'శోధన క్లియర్ చేయండి',
    allCategories: 'అన్నీ',
    allAreas: 'అన్ని ప్రాంతాలు',
    areaFilterLabel: 'ప్రాంతం లేదా పిన్‌కోడ్',
    useMyLocation: 'నా లొకేషన్ వాడండి',
    locating: 'గుర్తిస్తోంది...',
    sortedNearest: 'సమీపం నుండి',
    locationDenied:
      'లొకేషన్ అనుమతి నిరాకరించబడింది. చిత్తూరు టౌన్ కేంద్రం నుండి దూరం చూపుతోంది.',
    locationUnsupported:
      'ఈ బ్రౌజర్‌లో లొకేషన్ అందుబాటులో లేదు. చిత్తూరు టౌన్ దూరం చూపుతోంది.',
    navDirectory: 'డైరెక్టరీ',
    navFeatured: 'ఫీచర్డ్',
    navAdmin: 'అడ్మిన్',
    shareDirectory: 'షేర్',
    linkCopied: 'డైరెక్టరీ లింక్ కాపీ అయింది',
    addShopCta: 'మీ దుకాణం జోడించండి',
    featuredBadge: 'ఫీచర్డ్ లోకల్ పార్ట్‌నర్',
    verifiedLabel: 'ధృవీకరించబడింది',
    openNow: 'ఇప్పుడు తెరిచి ఉంది',
    closedNow: 'మూసి ఉంది',
    alwaysOpen: 'ప్రతిరోజూ తెరిచి ఉంది',
    awaySuffix: 'దూరంలో',
    fromTownCenter: 'టౌన్ కేంద్రం నుండి',
    hoursLabel: 'సమయం',
    ownerLabel: 'యజమాని',
    servicesLabel: 'సేవలు',
    noReviewsYet: 'కొత్తది',
    reviewsCount: (n) => `${n} సమీక్షలు`,
    resultsCount: (n) => `${n} జాబితాలు లభించాయి`,
    showingFeaturedOnly: 'ఫీచర్డ్ లోకల్ పార్ట్‌నర్లు మాత్రమే',
    showAllListings: 'అన్నీ చూపించు',
    callNow: 'కాల్ చేయండి',
    whatsappBook: 'వాట్సాప్',
    directions: 'దిశలు',
    detailsAndReviews: 'సమీక్షలు',
    loadingListings: 'స్థానిక డైరెక్టరీ లోడ్ అవుతోంది...',
    emptyTitle: 'సరిపోయే దుకాణాలు లేదా సేవలు లేవు',
    emptySubtitle:
      'వేరే పదాన్ని ప్రయత్నించండి, అన్ని ప్రాంతాలు ఎంచుకోండి, లేదా కొత్త దుకాణాన్ని జోడించండి.',
    resetFilters: 'ఫిల్టర్లు రీసెట్ చేయండి',
    sponsorshipNote:
      'స్థానిక దుకాణం ఉందా? ఫీచర్డ్ పార్ట్‌నర్ స్థానం ₹99–₹299/నెలకు ప్రారంభమవుతుంది.',
    whatsappMessage: (shopName) =>
      `అస్సలాము అలైకుమ్! నేను Khidmat Hub లో ${shopName} ని చూశాను. మీ సేవ గురించి తెలుసుకోవాలి లేదా బుక్ చేయాలి.`,
    shareMessage:
      'నమ్మకమైన స్థానిక బార్బర్లు, ఆటోలు, హలాల్ మాంసం దుకాణాలు, క్లినిక్‌లు మరియు మసీదుల కోసం Khidmat Hub:',
    categories: {
      barbers: 'బార్బర్లు & సెలూన్లు',
      auto: 'ఆటో & క్యాబ్‌లు',
      halal_food: 'హలాల్ మాంసం & ఫుడ్',
      grocery: 'కిరాణా & సరుకులు',
      electrician: 'ఎలక్ట్రీషియన్ & ప్లంబర్',
      mechanics: 'మెకానిక్‌లు',
      tailors: 'టైలర్లు',
      medical: 'మెడికల్ / క్లినిక్‌లు',
      masjids: 'మసీదులు & ప్రార్థన',
    },
    areas: {
      'Chittoor Town': 'చిత్తూరు టౌన్ (517001)',
      'Bazaar Street': 'బజార్ స్ట్రీట్ (517001)',
      'Greams Pet': 'గ్రీమ్స్ పేట (517002)',
      'Kongareddy Palli': 'కొంగారెడ్డి పల్లి (517001)',
      Kattamanchi: 'కట్టమంచి (517001)',
    },
    form: {
      title: 'మీ దుకాణం లేదా సేవను జోడించండి',
      subtitle:
        'ఉచిత 30-సెకన్ల నమోదు. స్థానిక అడ్మిన్ పరిశీలించి త్వరగా ఆమోదిస్తారు.',
      businessName: 'దుకాణం లేదా సేవ పేరు',
      businessNamePlaceholder: 'ఉదా., నూర్ ఆటో సర్వీస్ లేదా అమీనా టైలర్స్',
      ownerName: 'యజమాని పేరు',
      ownerNamePlaceholder: 'ఉదా., మహ్మద్ రఫీ',
      category: 'వర్గం',
      phone: 'ఫోన్ / వాట్సాప్ నంబర్',
      phonePlaceholder: '10 అంకెల మొబైల్ నంబర్',
      phoneHint: 'నేరుగా కాల్ మరియు వాట్సాప్ బటన్ల కోసం ఉపయోగించబడుతుంది.',
      area: 'ప్రాంతం',
      landmark: 'వీధి / గుర్తు',
      landmarkPlaceholder: 'ఉదా., పాత బస్టాండ్ దగ్గర',
      pincode: 'పిన్‌కోడ్',
      pincodePlaceholder: '517001',
      openingHours: 'తెరిచే సమయాలు',
      openingHoursPlaceholder: 'ఉదా., 8:00 AM – 9:30 PM',
      services: 'అందించే సేవలు',
      servicesPlaceholder: 'కామాతో వేరు చేసి రాయండి',
      description: 'చిన్న వివరణ',
      descriptionPlaceholder: 'మీ సేవల గురించి సంక్షిప్తంగా రాయండి.',
      photoLabel: 'దుకాణం ఫోటో (ఐచ్ఛికం)',
      photoHint: 'JPEG లేదా PNG — వేగం కోసం స్వయంగా చిన్నదిగా మార్చబడుతుంది.',
      removePhoto: 'ఫోటో తీసివేయండి',
      sponsorInterestNote:
        'మొదట కనిపించాలా? ఫీచర్డ్ లోకల్ పార్ట్‌నర్ (₹99–₹299/నెల) కోసం అడ్మిన్‌ను సంప్రదించండి.',
      submit: 'ఆమోదం కోసం పంపండి',
      submitting: 'సేవ్ అవుతోంది...',
      cancel: 'రద్దు చేయండి',
      successTitle: 'నమోదు అందింది',
      successBody:
        'మీ దుకాణం అడ్మిన్ పరిశీలన కోసం సేవ్ చేయబడింది. ఆమోదం తర్వాత వెంటనే డైరెక్టరీలో కనిపిస్తుంది.',
      addAnother: 'మరొక దుకాణం జోడించండి',
      done: 'డైరెక్టరీకి తిరిగి వెళ్ళండి',
      errors: {
        nameRequired: 'దయచేసి దుకాణం లేదా సేవ పేరు నమోదు చేయండి.',
        ownerRequired: 'దయచేసి యజమాని పేరు నమోదు చేయండి.',
        phoneInvalid: 'సరైన 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి.',
        areaRequired: 'దయచేసి ప్రాంతాన్ని ఎంచుకోండి.',
        landmarkRequired: 'దయచేసి సమీప గుర్తును నమోదు చేయండి.',
        pincodeInvalid: 'పిన్‌కోడ్ 6 అంకెలు ఉండాలి.',
        hoursRequired: 'దయచేసి సమయాలను నమోదు చేయండి.',
        descriptionRequired: 'కనీసం 10 అక్షరాల వివరణ రాయండి.',
        photoTooLarge: 'ఆ ఫోటోను చదవలేకపోయాము. మరో ఫోటో ప్రయత్నించండి.',
        saveFailed: 'బ్రౌజర్ స్టోరేజ్ నిండింది. సేవ్ చేయలేకపోయాము.',
      },
    },
    detail: {
      about: 'ఈ సేవ గురించి',
      address: 'చిరునామా',
      reviewsHeading: 'సమాజ సమీక్షలు',
      writeReview: 'సమీక్ష రాయండి',
      yourName: 'మీ పేరు',
      yourNamePlaceholder: 'ఉదా., సల్మాన్',
      yourRating: 'రేటింగ్',
      yourComment: 'మీ అనుభవం',
      yourCommentPlaceholder: 'సేవ ఎలా ఉంది? సమయానికి అందించారా?',
      postReview: 'సమీక్ష పంపండి',
      posting: 'పంపుతోంది...',
      reviewSuccess: 'ధన్యవాదాలు! మీ సమీక్ష జోడించబడింది.',
      nameError: 'దయచేసి మీ పేరు నమోదు చేయండి.',
      commentError: 'దయచేసి చిన్న వ్యాఖ్య రాయండి.',
      ratingError: 'దయచేసి స్టార్ రేటింగ్ ఎంచుకోండి.',
      close: 'మూసివేయండి',
    },
    admin: {
      title: 'అడ్మిన్ ఆమోద కన్సోల్',
      subtitle:
        'కొత్త దుకాణాలను ఆమోదించండి, ధృవీకరించండి మరియు ఫీచర్డ్ స్థానాలను నిర్వహించండి.',
      lock: 'అడ్మిన్ మూసివేయండి',
      changePin: 'PIN మార్చండి',
      exportJson: 'JSON ఎగుమతి',
      tabPending: 'పెండింగ్',
      tabApproved: 'ఆమోదించినవి',
      tabRejected: 'తిరస్కరించినవి',
      tabAll: 'అన్నీ',
      statTotal: 'మొత్తం',
      statPending: 'పెండింగ్',
      statApproved: 'ఆమోదం',
      statFeatured: 'ఫీచర్డ్',
      approve: 'ఆమోదించు',
      reject: 'తిరస్కరించు',
      feature: 'ఫీచర్ చేయండి',
      unfeature: 'ఫీచర్ తొలగించు',
      verify: 'ధృవీకరించు',
      unverify: 'ధృవీకరణ తీసివేయి',
      delete: 'తొలగించు',
      confirmDelete: 'నిర్ధారించు',
      cancelDelete: 'రద్దు',
      emptyQueue: 'ప్రస్తుతం ఇక్కడ జాబితాలు లేవు.',
      statusPending: 'పెండింగ్',
      statusApproved: 'ఆమోదించబడింది',
      statusRejected: 'తిరస్కరించబడింది',
      submittedOn: 'జోడించినది',
      launchTitle: '1-వారం స్థానిక ప్రారంభ జాబితా',
      launchSteps: [
        {
          title: '1. పబ్లిష్ చేసి లింక్ సేవ్ చేయండి',
          body: 'యాప్‌ను డిప్లాయ్ చేసి, పైన ఉన్న షేర్ బటన్ ద్వారా Khidmat Hub లింక్‌ను సేవ్ చేయండి.',
        },
        {
          title: '2. ముందుగా 25 దుకాణాలు జోడించండి',
          body: 'సమీప బార్బర్లు, ఆటో స్టాండ్లు, మాంసం దుకాణాలు, టైలర్లను కలిసి ఉచితంగా జోడించండి.',
        },
        {
          title: '3. వాట్సాప్ గ్రూపులలో షేర్ చేయండి',
          body: '2–3 స్థానిక వాట్సాప్ గ్రూపులలో లింక్ పోస్ట్ చేయండి.',
        },
      ],
      pinSetupTitle: 'అడ్మిన్ PIN సృష్టించండి',
      pinSetupSubtitle: 'ఈ పరికరంలో ఆమోదాలను రక్షించడానికి 4 అంకెల PIN ఎంచుకోండి.',
      pinUnlockTitle: 'అడ్మిన్ మోడ్',
      pinUnlockSubtitle: 'కొనసాగడానికి మీ 4 అంకెల PIN నమోదు చేయండి.',
      pinChangeTitle: 'కొత్త అడ్మిన్ PIN',
      pinChangeSubtitle: 'కొత్త 4 అంకెల PIN నమోదు చేయండి.',
      pinConfirmPrompt: 'నిర్ధారించడానికి అదే 4 అంకెలను మళ్ళీ నమోదు చేయండి.',
      pinMismatch: 'PIN సరిపోలలేదు. మళ్ళీ ప్రయత్నించండి.',
      pinWrong: 'తప్పు PIN. మళ్ళీ ప్రయత్నించండి.',
      pinSaved: 'అడ్మిన్ PIN నవీకరించబడింది.',
      pinResetLink: 'PIN మర్చిపోయారా?',
      pinResetConfirm: 'PIN రీసెట్ చేయండి',
      pinHintNote: 'ఈ పరికరంలో SHA-256 హ్యాష్‌గా సురక్షితంగా నిల్వ చేయబడుతుంది.',
    },
  },
  ur: {
    dir: 'rtl',
    brand: 'Khidmat Hub',
    backToHikmora: 'Qalbi OS',
    heroEyebrow: 'چتور مقامی کمیونٹی ڈائریکٹری',
    heroTitle: 'قابلِ اعتماد محلے کی دکانیں اور خدمات، بس ایک ٹیپ پر۔',
    heroSubtitle:
      'اپنی گلی کے قریب تصدیق شدہ نائی، آٹو ڈرائیور، حلال گوشت کی دکانیں، درزی، الیکٹریشن، مکینک، کلینک اور مساجد تلاش کریں۔',
    searchPlaceholder:
      'نائی، آٹو ڈرائیور، حلال گوشت، مکینک، درزی تلاش کریں...',
    clearSearch: 'تلاش صاف کریں',
    allCategories: 'سب',
    allAreas: 'تمام علاقے',
    areaFilterLabel: 'علاقہ یا پن کوڈ',
    useMyLocation: 'میری لوکیشن استعمال کریں',
    locating: 'تلاش جاری ہے...',
    sortedNearest: 'قریب ترین پہلے',
    locationDenied:
      'لوکیشن کی اجازت نہیں ملی۔ چتور ٹاؤن سینٹر سے فاصلہ دکھایا جا رہا ہے۔',
    locationUnsupported:
      'اس براؤزر میں لوکیشن دستیاب نہیں۔ چتور ٹاؤن سے فاصلہ دکھایا جا رہا ہے۔',
    navDirectory: 'ڈائریکٹری',
    navFeatured: 'نمایاں',
    navAdmin: 'ایڈمن',
    shareDirectory: 'شیئر',
    linkCopied: 'لنک کاپی ہو گیا',
    addShopCta: 'اپنی دکان شامل کریں',
    featuredBadge: 'نمایاں مقامی پارٹنر',
    verifiedLabel: 'تصدیق شدہ',
    openNow: 'ابھی کھلا ہے',
    closedNow: 'بند ہے',
    alwaysOpen: 'روزانہ کھلا',
    awaySuffix: 'دور',
    fromTownCenter: 'ٹاؤن سینٹر سے',
    hoursLabel: 'اوقات',
    ownerLabel: 'مالک',
    servicesLabel: 'خدمات',
    noReviewsYet: 'نیا',
    reviewsCount: (n) => `${n} تبصرے`,
    resultsCount: (n) => `${n} دکانیں ملیں`,
    showingFeaturedOnly: 'صرف نمایاں مقامی پارٹنرز',
    showAllListings: 'سب دکھائیں',
    callNow: 'کال کریں',
    whatsappBook: 'واٹس ایپ',
    directions: 'راستہ',
    detailsAndReviews: 'تبصرے',
    loadingListings: 'مقامی ڈائریکٹری لوڈ ہو رہی ہے...',
    emptyTitle: 'کوئی دکان یا خدمت نہیں ملی',
    emptySubtitle:
      'دوسرا لفظ آزمائیں، تمام علاقے منتخب کریں، یا خود ایک قابلِ اعتماد دکان شامل کریں۔',
    resetFilters: 'فلٹر صاف کریں',
    sponsorshipNote:
      'کیا آپ کی دکان ہے؟ سب سے اوپر نمایاں جگہ صرف ₹99–₹299 ماہانہ سے دستیاب ہے۔',
    whatsappMessage: (shopName) =>
      `السلام علیکم! میں نے Khidmat Hub پر ${shopName} دیکھا اور آپ کی خدمت کے بارے میں معلوم کرنا یا بکنگ کرانا چاہتا ہوں۔`,
    shareMessage:
      'قابلِ اعتماد مقامی نائی، آٹو، حلال گوشت کی دکانوں، کلینکس اور مساجد کے لیے Khidmat Hub دیکھیں:',
    categories: {
      barbers: 'نائی اور سیلون',
      auto: 'آٹو اور کیب',
      halal_food: 'حلال گوشت اور کھانا',
      grocery: 'کریانہ / گروسری',
      electrician: 'الیکٹریشن اور پلمبر',
      mechanics: 'مکینک',
      tailors: 'درزی',
      medical: 'میڈیکل / کلینک',
      masjids: 'مساجد اور نماز',
    },
    areas: {
      'Chittoor Town': 'چتور ٹاؤن (517001)',
      'Bazaar Street': 'بازار اسٹریٹ (517001)',
      'Greams Pet': 'گریمز پیٹ (517002)',
      'Kongareddy Palli': 'کونگاریڈی پلی (517001)',
      Kattamanchi: 'کٹامنچی (517001)',
    },
    form: {
      title: 'اپنی دکان یا خدمت شامل کریں',
      subtitle:
        'مفت 30 سیکنڈ کا اندراج۔ مقامی ایڈمن جلد جائزہ لے کر منظور کر دے گا۔',
      businessName: 'دکان یا خدمت کا نام',
      businessNamePlaceholder: 'مثلاً نور آٹو سروس یا آمنہ ٹیلرز',
      ownerName: 'مالک کا نام',
      ownerNamePlaceholder: 'مثلاً محمد رفیع',
      category: 'زمرہ',
      phone: 'فون / واٹس ایپ نمبر',
      phonePlaceholder: '10 ہندسوں کا موبائل نمبر',
      phoneHint: 'براہِ راست کال اور واٹس ایپ بکنگ کے لیے استعمال ہوگا۔',
      area: 'علاقہ',
      landmark: 'گلی / مشہور جگہ',
      landmarkPlaceholder: 'مثلاً پرانے بس اسٹینڈ کے قریب',
      pincode: 'پن کوڈ',
      pincodePlaceholder: '517001',
      openingHours: 'کھلنے کے اوقات',
      openingHoursPlaceholder: 'مثلاً 8:00 AM – 9:30 PM',
      services: 'دستیاب خدمات',
      servicesPlaceholder: 'کوما سے الگ کر کے لکھیں',
      description: 'مختصر تعارف',
      descriptionPlaceholder: 'اپنی دکان یا خدمت کے بارے میں مختصر لکھیں۔',
      photoLabel: 'دکان کی تصویر (اختیاری)',
      photoHint: 'JPEG یا PNG — تیزی کے لیے خود بخود چھوٹی کر دی جائے گی۔',
      removePhoto: 'تصویر ہٹائیں',
      sponsorInterestNote:
        'سب سے اوپر دکھائی دینا چاہتے ہیں؟ نمایاں پارٹنر سلاٹ (₹99–₹299/ماہ) کے لیے ایڈمن سے رابطہ کریں۔',
      submit: 'منظوری کے لیے جمع کریں',
      submitting: 'محفوظ ہو رہا ہے...',
      cancel: 'منسوخ کریں',
      successTitle: 'درخواست موصول ہوگئی',
      successBody:
        'آپ کی دکان منظوری کے انتظار میں محفوظ کر لی گئی ہے۔ ایڈمن کی منظوری کے فوراً بعد سب کو نظر آئے گی۔',
      addAnother: 'ایک اور دکان شامل کریں',
      done: 'ڈائریکٹری پر واپس جائیں',
      errors: {
        nameRequired: 'براہِ کرم دکان یا خدمت کا نام درج کریں۔',
        ownerRequired: 'براہِ کرم مالک کا نام درج کریں۔',
        phoneInvalid: 'درست 10 ہندسوں کا موبائل نمبر درج کریں۔',
        areaRequired: 'براہِ کرم علاقہ منتخب کریں۔',
        landmarkRequired: 'براہِ کرم قریبی نشانی درج کریں۔',
        pincodeInvalid: 'پن کوڈ 6 ہندسوں کا ہونا چاہیے۔',
        hoursRequired: 'براہِ کرم کھلنے کے اوقات درج کریں۔',
        descriptionRequired: 'کم از کم 10 حروف کا مختصر تعارف لکھیں۔',
        photoTooLarge: 'یہ تصویر پڑھی نہیں جا سکی۔ کوئی دوسری تصویر آزمائیں۔',
        saveFailed: 'براؤزر کی جگہ بھر گئی ہے۔ محفوظ نہیں ہو سکا۔',
      },
    },
    detail: {
      about: 'اس خدمت کے بارے میں',
      address: 'پتہ',
      reviewsHeading: 'کمیونٹی تبصرے',
      writeReview: 'اپنا تبصرہ لکھیں',
      yourName: 'آپ کا نام',
      yourNamePlaceholder: 'مثلاً سلمان',
      yourRating: 'ریٹنگ',
      yourComment: 'آپ کا تجربہ',
      yourCommentPlaceholder: 'خدمت کیسی رہی؟ کیا وقت اور رویہ اچھا تھا؟',
      postReview: 'تبصرہ شامل کریں',
      posting: 'بھیجا جا رہا ہے...',
      reviewSuccess: 'شکریہ! آپ کا تبصرہ شامل کر دیا گیا ہے۔',
      nameError: 'براہِ کرم اپنا نام درج کریں۔',
      commentError: 'براہِ کرم مختصر تبصرہ لکھیں۔',
      ratingError: 'براہِ کرم اسٹار ریٹنگ منتخب کریں۔',
      close: 'بند کریں',
    },
    admin: {
      title: 'ایڈمن منظوری پینل',
      subtitle:
        'نئی دکانیں منظور کریں، تصدیق کریں اور نمایاں مقامی پارٹنرز (₹99–₹299/ماہ) کا انتظام کریں۔',
      lock: 'ایڈمن بند کریں',
      changePin: 'PIN بدلیں',
      exportJson: 'JSON ڈاؤن لوڈ',
      tabPending: 'زیرِ التوا',
      tabApproved: 'منظور شدہ',
      tabRejected: 'مسترد',
      tabAll: 'سب',
      statTotal: 'کل',
      statPending: 'زیرِ التوا',
      statApproved: 'منظور',
      statFeatured: 'نمایاں',
      approve: 'منظور کریں',
      reject: 'مسترد کریں',
      feature: 'نمایاں بنائیں',
      unfeature: 'نمایاں ہٹائیں',
      verify: 'تصدیق کریں',
      unverify: 'تصدیق ہٹائیں',
      delete: 'حذف کریں',
      confirmDelete: 'حذف کی تصدیق',
      cancelDelete: 'منسوخ',
      emptyQueue: 'اس فہرست میں فی الحال کوئی اندراج نہیں۔',
      statusPending: 'زیرِ التوا',
      statusApproved: 'منظور شدہ',
      statusRejected: 'مسترد',
      submittedOn: 'شامل کیا گیا',
      launchTitle: '1 ہفتے کی مقامی لانچ چیک لسٹ',
      launchSteps: [
        {
          title: '1. پبلش کریں اور لنک محفوظ کریں',
          body: 'ایپ کو لائیو کریں اور اوپر موجود شیئر بٹن سے Khidmat Hub کا لنک محفوظ کر لیں۔',
        },
        {
          title: '2. پہلے 25 مقامی دکاندار شامل کریں',
          body: 'قریبی نائی، آٹو اسٹینڈ، گوشت کی دکانوں اور درزیوں کے پاس جا کر مفت اندراج کریں۔',
        },
        {
          title: '3. واٹس ایپ گروپس میں شیئر کریں',
          body: '2 سے 3 مقامی واٹس ایپ گروپس میں لنک بھیجیں تاکہ فوراً استعمال شروع ہو۔',
        },
      ],
      pinSetupTitle: 'ایڈمن PIN بنائیں',
      pinSetupSubtitle: 'اس ڈیوائس پر منظوری محفوظ رکھنے کے لیے 4 ہندسوں کا PIN منتخب کریں۔',
      pinUnlockTitle: 'ایڈمن موڈ',
      pinUnlockSubtitle: 'جاری رکھنے کے لیے اپنا 4 ہندسوں کا PIN درج کریں۔',
      pinChangeTitle: 'نیا ایڈمن PIN',
      pinChangeSubtitle: 'نیا 4 ہندسوں کا PIN درج کریں۔',
      pinConfirmPrompt: 'تصدیق کے لیے وہی 4 ہندسے دوبارہ درج کریں۔',
      pinMismatch: 'PIN میل نہیں کھایا۔ دوبارہ کوشش کریں۔',
      pinWrong: 'غلط PIN۔ دوبارہ کوشش کریں۔',
      pinSaved: 'ایڈمن PIN تبدیل ہو گیا۔',
      pinResetLink: 'PIN بھول گئے؟',
      pinResetConfirm: 'PIN ری سیٹ کریں',
      pinHintNote: 'اس ڈیوائس پر محفوظ SHA-256 ہیش کے طور پر محفوظ کیا جاتا ہے۔',
    },
  },
  hi: {
    dir: 'ltr',
    brand: 'Khidmat Hub',
    backToHikmora: 'Qalbi OS',
    heroEyebrow: 'चित्तूर स्थानीय कम्युनिटी डायरेक्टरी',
    heroTitle: 'भरोसेमंद मोहल्ले की दुकानें और सेवाएँ, बस एक टैप पर।',
    heroSubtitle:
      'अपनी गली के पास सत्यापित नाई, ऑटो ड्राइवर, हलाल मीट शॉप, दर्जी, इलेक्ट्रीशियन, मैकेनिक, क्लिनिक और मस्जिद खोजें।',
    searchPlaceholder:
      'नाई, ऑटो ड्राइवर, हलाल मीट, मैकेनिक, दर्जी खोजें...',
    clearSearch: 'खोज साफ करें',
    allCategories: 'सभी',
    allAreas: 'सभी इलाके',
    areaFilterLabel: 'इलाका या पिनकोड',
    useMyLocation: 'मेरी लोकेशन इस्तेमाल करें',
    locating: 'खोज रहा है...',
    sortedNearest: 'सबसे नज़दीक पहले',
    locationDenied:
      'लोकेशन की अनुमति नहीं मिली। चित्तूर टाउन सेंटर से दूरी दिखाई जा रही है।',
    locationUnsupported:
      'इस ब्राउज़र में लोकेशन उपलब्ध नहीं है। चित्तूर टाउन से दूरी दिखाई जा रही है।',
    navDirectory: 'डायरेक्टरी',
    navFeatured: 'फ़ीचर्ड',
    navAdmin: 'एडमिन',
    shareDirectory: 'शेयर',
    linkCopied: 'डायरेक्टरी लिंक कॉपी हो गया',
    addShopCta: 'अपनी दुकान जोड़ें',
    featuredBadge: 'फ़ीचर्ड लोकल पार्टनर',
    verifiedLabel: 'सत्यापित',
    openNow: 'अभी खुला है',
    closedNow: 'बंद है',
    alwaysOpen: 'रोज़ाना खुला',
    awaySuffix: 'दूर',
    fromTownCenter: 'टाउन सेंटर से',
    hoursLabel: 'समय',
    ownerLabel: 'मालिक',
    servicesLabel: 'सेवाएँ',
    noReviewsYet: 'नया',
    reviewsCount: (n) => `${n} समीक्षाएँ`,
    resultsCount: (n) => `${n} लिस्टिंग मिलीं`,
    showingFeaturedOnly: 'केवल फ़ीचर्ड लोकल पार्टनर',
    showAllListings: 'सभी दिखाएँ',
    callNow: 'कॉल करें',
    whatsappBook: 'व्हाट्सऐप',
    directions: 'दिशा-निर्देश',
    detailsAndReviews: 'समीक्षाएँ',
    loadingListings: 'स्थानीय डायरेक्टरी लोड हो रही है...',
    emptyTitle: 'कोई दुकान या सेवा नहीं मिली',
    emptySubtitle:
      'कोई दूसरा शब्द आज़माएँ, सभी इलाके चुनें, या खुद एक भरोसेमंद दुकान जोड़ें।',
    resetFilters: 'फ़िल्टर रीसेट करें',
    sponsorshipNote:
      'क्या आपकी दुकान है? सबसे ऊपर फ़ीचर्ड स्लॉट ₹99–₹299/माह से शुरू होते हैं।',
    whatsappMessage: (shopName) =>
      `अस्सलामु अलैकुम! मैंने Khidmat Hub पर ${shopName} देखा और आपकी सेवा के बारे में जानकारी या बुकिंग लेना चाहता हूँ।`,
    shareMessage:
      'भरोसेमंद स्थानीय नाई, ऑटो, हलाल मीट शॉप, क्लिनिक और मस्जिदों के लिए Khidmat Hub:',
    categories: {
      barbers: 'नाई और सैलून',
      auto: 'ऑटो और कैब',
      halal_food: 'हलाल मीट और फ़ूड',
      grocery: 'किराना / राशन',
      electrician: 'इलेक्ट्रीशियन और प्लंबर',
      mechanics: 'मैकेनिक',
      tailors: 'दर्जी',
      medical: 'मेडिकल / क्लिनिक',
      masjids: 'मस्जिद और नमाज़',
    },
    areas: {
      'Chittoor Town': 'चित्तूर टाउन (517001)',
      'Bazaar Street': 'बाज़ार स्ट्रीट (517001)',
      'Greams Pet': 'ग्रीम्स पेट (517002)',
      'Kongareddy Palli': 'कोंगारेड्डी पल्ली (517001)',
      Kattamanchi: 'कट्टामंची (517001)',
    },
    form: {
      title: 'अपनी दुकान या सेवा जोड़ें',
      subtitle:
        'मुफ़्त 30-सेकंड का फ़ॉर्म। स्थानीय एडमिन जांचकर जल्दी स्वीकृत करेगा।',
      businessName: 'दुकान या सेवा का नाम',
      businessNamePlaceholder: 'उदा., नूर ऑटो सर्विस या अमीना टेलर्स',
      ownerName: 'मालिक का नाम',
      ownerNamePlaceholder: 'उदा., मोहम्मद रफ़ी',
      category: 'श्रेणी',
      phone: 'फ़ोन / व्हाट्सऐप नंबर',
      phonePlaceholder: '10 अंकों का मोबाइल नंबर',
      phoneHint: 'सीधे कॉल और व्हाट्सऐप बुकिंग बटन के लिए उपयोग होगा।',
      area: 'इलाका',
      landmark: 'गली / लैंडमार्क',
      landmarkPlaceholder: 'उदा., पुराने बस स्टैंड के पास',
      pincode: 'पिनकोड',
      pincodePlaceholder: '517001',
      openingHours: 'खुलने का समय',
      openingHoursPlaceholder: 'उदा., 8:00 AM – 9:30 PM',
      services: 'दी जाने वाली सेवाएँ',
      servicesPlaceholder: 'कॉमा से अलग करके लिखें',
      description: 'संक्षिप्त विवरण',
      descriptionPlaceholder: 'अपनी दुकान या सेवा के बारे में छोटा परिचय लिखें।',
      photoLabel: 'दुकान की फ़ोटो (वैकल्पिक)',
      photoHint: 'JPEG या PNG — ऐप को तेज़ रखने के लिए अपने आप रीसाइज़ होगी।',
      removePhoto: 'फ़ोटो हटाएँ',
      sponsorInterestNote:
        'सबसे ऊपर दिखना चाहते हैं? फ़ीचर्ड लोकल पार्टनर (₹99–₹299/माह) के लिए एडमिन से बात करें।',
      submit: 'स्वीकृति के लिए भेजें',
      submitting: 'सेव हो रहा है...',
      cancel: 'रद्द करें',
      successTitle: 'अनुरोध मिल गया',
      successBody:
        'आपकी दुकान जांच के लिए सेव कर दी गई है। एडमिन द्वारा स्वीकृत होते ही यह सभी को दिखाई देगी।',
      addAnother: 'एक और दुकान जोड़ें',
      done: 'डायरेक्टरी पर लौटें',
      errors: {
        nameRequired: 'कृपया दुकान या सेवा का नाम दर्ज करें।',
        ownerRequired: 'कृपया मालिक का नाम दर्ज करें।',
        phoneInvalid: 'कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।',
        areaRequired: 'कृपया इलाका चुनें।',
        landmarkRequired: 'कृपया नज़दीकी पता या लैंडमार्क लिखें।',
        pincodeInvalid: 'पिनकोड 6 अंकों का होना चाहिए।',
        hoursRequired: 'कृपया खुलने का समय दर्ज करें।',
        descriptionRequired: 'कम से कम 10 अक्षरों का विवरण लिखें।',
        photoTooLarge: 'यह फ़ोटो पढ़ी नहीं जा सकी। कृपया दूसरी फ़ोटो चुनें।',
        saveFailed: 'ब्राउज़र स्टोरेज भर गया है। सेव नहीं हो सका।',
      },
    },
    detail: {
      about: 'इस सेवा के बारे में',
      address: 'पता',
      reviewsHeading: 'कम्युनिटी समीक्षाएँ',
      writeReview: 'समीक्षा लिखें',
      yourName: 'आपका नाम',
      yourNamePlaceholder: 'उदा., सलमान',
      yourRating: 'रेटिंग',
      yourComment: 'आपका अनुभव',
      yourCommentPlaceholder: 'सेवा कैसी थी? क्या व्यवहार और समय अच्छा था?',
      postReview: 'समीक्षा पोस्ट करें',
      posting: 'भेजा जा रहा है...',
      reviewSuccess: 'धन्यवाद! आपकी समीक्षा जोड़ दी गई है।',
      nameError: 'कृपया अपना नाम लिखें।',
      commentError: 'कृपया संक्षिप्त टिप्पणी लिखें।',
      ratingError: 'कृपया स्टार रेटिंग चुनें।',
      close: 'बंद करें',
    },
    admin: {
      title: 'एडमिन स्वीकृति पैनल',
      subtitle:
        'नई दुकानों को स्वीकृत करें, सत्यापित करें और फ़ीचर्ड स्लॉट (₹99–₹299/माह) प्रबंधित करें।',
      lock: 'एडमिन बंद करें',
      changePin: 'PIN बदलें',
      exportJson: 'JSON निर्यात करें',
      tabPending: 'लंबित',
      tabApproved: 'स्वीकृत',
      tabRejected: 'अस्वीकृत',
      tabAll: 'सभी',
      statTotal: 'कुल',
      statPending: 'लंबित',
      statApproved: 'स्वीकृत',
      statFeatured: 'फ़ीचर्ड',
      approve: 'स्वीकृत करें',
      reject: 'अस्वीकृत करें',
      feature: 'फ़ीचर्ड करें',
      unfeature: 'फ़ीचर्ड हटाएँ',
      verify: 'सत्यापित करें',
      unverify: 'सत्यापन हटाएँ',
      delete: 'हटाएँ',
      confirmDelete: 'हटाने की पुष्टि',
      cancelDelete: 'रद्द करें',
      emptyQueue: 'इस सूची में अभी कोई प्रविष्टि नहीं है।',
      statusPending: 'लंबित',
      statusApproved: 'स्वीकृत',
      statusRejected: 'अस्वीकृत',
      submittedOn: 'जोड़ा गया',
      launchTitle: '1-सप्ताह स्थानीय लॉन्च चेकलिस्ट',
      launchSteps: [
        {
          title: '1. पब्लिश करें और लिंक सेव करें',
          body: 'ऐप लाइव करें और ऊपर शेयर बटन से Khidmat Hub का सीधा लिंक सेव करें।',
        },
        {
          title: '2. पहले 25 दुकानदार जोड़ें',
          body: 'पास के नाई, ऑटो स्टैंड, मीट शॉप और दर्जियों से मिलकर मुफ़्त में उनकी जानकारी जोड़ें।',
        },
        {
          title: '3. व्हाट्सऐप ग्रुप में शेयर करें',
          body: '2–3 स्थानीय व्हाट्सऐप ग्रुप में लिंक भेजें ताकि ग्राहक और दुकानदार तुरंत जुड़ें।',
        },
      ],
      pinSetupTitle: 'एडमिन PIN बनाएँ',
      pinSetupSubtitle: 'इस डिवाइस पर स्वीकृतियाँ सुरक्षित रखने के लिए 4 अंकों का PIN चुनें।',
      pinUnlockTitle: 'एडमिन मोड',
      pinUnlockSubtitle: 'आगे बढ़ने के लिए अपना 4 अंकों का PIN दर्ज करें।',
      pinChangeTitle: 'नया एडमिन PIN',
      pinChangeSubtitle: 'नया 4 अंकों का PIN दर्ज करें।',
      pinConfirmPrompt: 'पुष्टि के लिए वही 4 अंक दोबारा दर्ज करें।',
      pinMismatch: 'PIN मेल नहीं खाया। कृपया फिर से कोशिश करें।',
      pinWrong: 'गलत PIN। कृपया फिर से कोशिश करें।',
      pinSaved: 'एडमिन PIN अपडेट हो गया।',
      pinResetLink: 'PIN भूल गए?',
      pinResetConfirm: 'PIN रीसेट करें',
      pinHintNote: 'इस डिवाइस पर सुरक्षित SHA-256 हैश के रूप में सहेजा जाता है।',
    },
  },
};
