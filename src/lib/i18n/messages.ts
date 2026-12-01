export type SupportedUiLang = 'en' | 'hi' | 'kn';

export interface FarmerUiStrings {
  greeting: string;
  checkDueToday: string;
  checkUpToDate: string;
  checkMyCrop: string;
  checkMyCropDesc: string;
  myCropPlan: string;
  myCropPlanDesc: string;
  weather: string;
  weatherNotConnected: string;
  cropHistory: string;
  cropHistoryDesc: string;
  todaysTasks: string;
  todaysTasksDesc: string;
  seeAllTasks: string;
  languageLabel: string;
  moreDetails: string;
  hideDetails: string;
  markDone: string;
  done: string;
  listen: string;
  stop: string;
  navHome: string;
  navCheckCrop: string;
  navMyPlan: string;
  navHistory: string;
  navMore: string;
  onlineLabel: string;
  offlineLabel: string;
}

const MESSAGES: Record<SupportedUiLang, FarmerUiStrings> = {
  en: {
    greeting: 'Hello',
    checkDueToday: 'Your weekly crop check is due today.',
    checkUpToDate: 'Your crop check is up to date.',
    checkMyCrop: 'Check My Crop',
    checkMyCropDesc: 'Take or add 5 leaf photos for this week.',
    myCropPlan: 'My Crop Plan',
    myCropPlanDesc: 'See simple care tasks for this week.',
    weather: 'Weather',
    weatherNotConnected: 'Not available yet — live weather not connected.',
    cropHistory: 'Crop History',
    cropHistoryDesc: 'See past crop checks and changes.',
    todaysTasks: "Today's Tasks",
    todaysTasksDesc: 'Simple things to check in your field this week.',
    seeAllTasks: 'See all',
    languageLabel: 'Language',
    moreDetails: 'More details',
    hideDetails: 'Hide details',
    markDone: 'Mark Done',
    done: 'Done ✓',
    listen: 'Listen',
    stop: 'Stop',
    navHome: 'Home',
    navCheckCrop: 'Check Crop',
    navMyPlan: 'My Plan',
    navHistory: 'History',
    navMore: 'More',
    onlineLabel: 'Online',
    offlineLabel: 'Offline',
  },
  hi: {
    greeting: 'नमस्ते',
    checkDueToday: 'आपकी साप्ताहिक फसल जांच आज देय है।',
    checkUpToDate: 'आपकी फसल जांच पूरी है।',
    checkMyCrop: 'फसल जांचें',
    checkMyCropDesc: 'इस सप्ताह के लिए 5 पत्तियों की फोटो लें।',
    myCropPlan: 'मेरी फसल योजना',
    myCropPlanDesc: 'इस सप्ताह के सरल देखभाल कार्य देखें।',
    weather: 'मौसम',
    weatherNotConnected: 'अभी उपलब्ध नहीं — लाइव मौसम जुड़ा नहीं है।',
    cropHistory: 'फसल इतिहास',
    cropHistoryDesc: 'पिछली जांच और बदलाव देखें।',
    todaysTasks: 'आज के कार्य',
    todaysTasksDesc: 'इस सप्ताह खेत में देखने के सरल कार्य।',
    seeAllTasks: 'सभी देखें',
    languageLabel: 'भाषा',
    moreDetails: 'अधिक जानकारी',
    hideDetails: 'जानकारी छिपाएं',
    markDone: 'पूर्ण करें',
    done: 'पूर्ण ✓',
    listen: 'सुनें',
    stop: 'रोकें',
    navHome: 'होम',
    navCheckCrop: 'फसल जांच',
    navMyPlan: 'मेरी योजना',
    navHistory: 'इतिहास',
    navMore: 'अधिक',
    onlineLabel: 'ऑनलाइन',
    offlineLabel: 'ऑफ़लाइन',
  },
  kn: {
    greeting: 'ನಮಸ್ಕಾರ',
    checkDueToday: 'ನಿಮ್ಮ ವಾರದ ಬೆಳೆ ಪರಿಶೀಲನೆ ಇಂದು ಬಾಕಿ ಇದೆ.',
    checkUpToDate: 'ನಿಮ್ಮ ಬೆಳೆ ಪರಿಶೀಲನೆ ಪೂರ್ಣಗೊಂಡಿದೆ.',
    checkMyCrop: 'ಬೆಳೆ ಪರಿಶೀಲಿಸಿ',
    checkMyCropDesc: 'ಈ ವಾರಕ್ಕೆ 5 ಎಲೆಗಳ ಫೋಟೋಗಳನ್ನು ಸೇರಿಸಿ.',
    myCropPlan: 'ನನ್ನ ಬೆಳೆ ಯೋಜನೆ',
    myCropPlanDesc: 'ಈ ವಾರದ ಸರಳ ಆರೈಕೆ ಕೆಲಸಗಳನ್ನು ನೋಡಿ.',
    weather: 'ಹವಾಮಾನ',
    weatherNotConnected: 'ಇನ್ನೂ ಲಭ್ಯವಿಲ್ಲ — ಲೈವ್ ಹವಾಮಾನ ಸಂಪರ್ಕಗೊಂಡಿಲ್ಲ.',
    cropHistory: 'ಬೆಳೆ ಇತಿಹಾಸ',
    cropHistoryDesc: 'ಹಿಂದಿನ ಪರಿಶೀಲನೆಗಳು ಮತ್ತು ಬದಲಾವಣೆಗಳನ್ನು ನೋಡಿ.',
    todaysTasks: 'ಇಂದಿನ ಕೆಲಸಗಳು',
    todaysTasksDesc: 'ಈ ವಾರ ಹೊಲದಲ್ಲಿ ಗಮನಿಸಬೇಕಾದ ಸರಳ ಕೆಲಸಗಳು.',
    seeAllTasks: 'ಎಲ್ಲವನ್ನೂ ನೋಡಿ',
    languageLabel: 'ಭಾಷೆ',
    moreDetails: 'ಹೆಚ್ಚಿನ ವಿವರಗಳು',
    hideDetails: 'ವಿವರಗಳನ್ನು ಮರೆಮಾಡಿ',
    markDone: 'ಮುಗಿದಿದೆ',
    done: 'ಮುಗಿದಿದೆ ✓',
    listen: 'ಕೇಳಿ',
    stop: 'ನಿಲ್ಲಿಸಿ',
    navHome: 'ಮುಖಪುಟ',
    navCheckCrop: 'ಪರಿಶೀಲಿಸಿ',
    navMyPlan: 'ಯೋಜನೆ',
    navHistory: 'ಇತಿಹಾಸ',
    navMore: 'ಇನ್ನಷ್ಟು',
    onlineLabel: 'ಆನ್‌ಲೈನ್',
    offlineLabel: 'ಆಫ್‌ಲೈನ್',
  },
};

export function getFarmerStrings(langCode?: string): FarmerUiStrings {
  if (langCode === 'hi') return MESSAGES.hi;
  if (langCode === 'kn') return MESSAGES.kn;
  return MESSAGES.en;
}

export function getNavLabel(
  id: string,
  langCode?: string,
  fallback?: string,
): string {
  const s = getFarmerStrings(langCode);
  switch (id) {
    case 'dashboard':
      return s.navHome;
    case 'scouting':
      return s.navCheckCrop;
    case 'maintenance':
      return s.navMyPlan;
    case 'history':
      return s.navHistory;
    case 'more':
      return s.navMore;
    default:
      return fallback ?? id;
  }
}
