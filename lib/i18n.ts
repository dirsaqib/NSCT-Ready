// Interface text (English only). Add a key here, then use t("key") in a client component.
export type Locale = "en";

const en: Record<string, string> = {
  "nav.prepare": "Prepare", "nav.dashboard": "Dashboard", "nav.learn": "Syllabus and lessons", "nav.diagnostic": "Diagnostic test", "nav.mock": "Mock tests",
  "nav.practice": "Practice", "nav.plan": "Study plan", "nav.results": "My results", "nav.mistakes": "Mistakes notebook", "nav.bookmarks": "Saved questions",
  "nav.tutor": "AI tutor", "nav.discuss": "Doubts and discussion", "nav.leaderboard": "Leaderboard", "nav.messages": "Messages", "nav.pro": "Pro access",
  "nav.profile": "My profile", "nav.help": "Help centre", "nav.support": "Support", "nav.security": "Security",
  "status.PENDING": "Waiting for verification", "status.VERIFIED": "Verified", "status.ACTIVE": "Active", "status.BLOCKED": "Blocked",
  "test.next": "Next", "test.previous": "Previous", "test.flag": "Flag for review", "test.submit": "Submit test", "test.saved": "Saved",
  "test.offline": "You are offline. Your answers are saved on this device and will sync when you reconnect.", "test.selectAll": "Select all correct answers",
  "common.save": "Save", "common.signout": "Sign out",
};

export const dict: Record<Locale, Record<string, string>> = { en };
export const t = (_locale: Locale, key: string) => en[key] || key;
