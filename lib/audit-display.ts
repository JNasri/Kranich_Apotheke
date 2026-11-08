const actions: Record<string, [string, string]> = {
  CLOCK_IN: ["Eingestempelt", "Clocked in"],
  CLOCK_OUT: ["Ausgestempelt", "Clocked out"],
  CLOCK_EVENT_REJECTED: ["Zeitbuchung abgelehnt", "Attendance event rejected"],
  ATTENDANCE_CORRECTED: ["Arbeitszeit korrigiert", "Working time corrected"],
  ATTENDANCE_VOIDED: ["Zeiteintrag storniert", "Time entry voided"],
  ATTENDANCE_VIEWED: ["Zeitnachweise eingesehen", "Attendance records viewed"],
  USER_CREATED: ["Konto angelegt", "Account created"],
  USER_UPDATED: ["Konto geändert", "Account updated"],
  USER_DEACTIVATED: ["Konto deaktiviert", "Account deactivated"],
  USER_BOOTSTRAPPED: [
    "Erste Apothekenleitung eingerichtet",
    "Initial manager created",
  ],
  USER_PIN_UPGRADED: [
    "Terminal-PIN sicher migriert",
    "Terminal PIN migrated securely",
  ],
  USER_PASSWORD_CHANGED: [
    "Passwort geändert; Sitzungen beendet",
    "Password changed; sessions ended",
  ],
  AUTH_LOGIN_SUCCEEDED: ["Angemeldet", "Signed in"],
  AUTH_LOGIN_FAILED: ["Anmeldung fehlgeschlagen", "Sign-in failed"],
  AUTH_LOGIN_BLOCKED: [
    "Anmeldung vorübergehend gesperrt",
    "Sign-in temporarily blocked",
  ],
  AUTH_LOGOUT: ["Abgemeldet", "Signed out"],
  AUTH_MFA_ENABLED: [
    "Zwei-Faktor-Anmeldung aktiviert",
    "Two-factor sign-in enabled",
  ],
  AUTH_MFA_DISABLED: [
    "Zwei-Faktor-Anmeldung deaktiviert",
    "Two-factor sign-in disabled",
  ],
  AUTH_MFA_SETUP_STARTED: [
    "Authenticator-Einrichtung begonnen",
    "Authenticator setup started",
  ],
  AUTH_MFA_VERIFIED: ["Zweiten Faktor bestätigt", "Second factor verified"],
  AUTH_MFA_FAILED: ["Zweiter Faktor fehlgeschlagen", "Second factor failed"],
  AUTH_ACCOUNT_VIEWED: [
    "Kontosicherheit eingesehen",
    "Account security viewed",
  ],
  AUTH_ACCOUNT_CHANGE_DENIED: [
    "Kontosicherheitsprüfung fehlgeschlagen",
    "Account security verification failed",
  ],
  REQUEST_CREATED: ["Anfrage eingereicht", "Request submitted"],
  REQUEST_REVIEWED: ["Anfrage bearbeitet", "Request reviewed"],
  REQUEST_CANCELLED: ["Anfrage zurückgezogen", "Request cancelled"],
  TEAM_REQUESTS_VIEWED: ["Teamanfragen eingesehen", "Team requests viewed"],
  OWN_REQUESTS_VIEWED: ["Eigene Anfragen eingesehen", "Own requests viewed"],
  DEVICE_CREATED: ["Terminal registriert", "Terminal registered"],
  DEVICE_PAIRED: ["Terminal gekoppelt", "Terminal paired"],
  DEVICE_REVOKED: ["Terminalzugriff widerrufen", "Terminal access revoked"],
  DEVICE_PAIRING_FAILED: [
    "Terminalkopplung fehlgeschlagen",
    "Terminal pairing failed",
  ],
  DEVICE_PAIRING_BLOCKED: [
    "Terminalkopplung vorübergehend gesperrt",
    "Terminal pairing temporarily blocked",
  ],
  TERMINAL_PIN_VERIFIED: [
    "Mitarbeitercode am Terminal bestätigt",
    "Employee code verified at terminal",
  ],
  TERMINAL_PIN_FAILED: ["Ungültiger Mitarbeitercode", "Invalid employee code"],
  TERMINAL_ACCESS_DENIED: [
    "Nicht gekoppeltes Gerät abgewiesen",
    "Unpaired device denied",
  ],
  TERMINAL_RATE_LIMITED: [
    "Terminalanfragen begrenzt",
    "Terminal requests throttled",
  ],
  PHARMACY_UPDATED: [
    "Apothekeneinstellungen geändert",
    "Pharmacy settings changed",
  ],
  SETTINGS_VIEWED: ["Einstellungen eingesehen", "Settings viewed"],
  REPORT_VIEWED: [
    "Arbeitszeitauswertung eingesehen",
    "Working time report viewed",
  ],
  REPORT_EXPORTED: [
    "Arbeitszeiten als CSV exportiert",
    "Working time exported as CSV",
  ],
  REPORT_PRINT_REQUESTED: [
    "Druck/PDF-Ansicht angefordert",
    "Print/PDF view requested",
  ],
  AUDIT_VIEWED: ["Aktivitätsprotokoll eingesehen", "Activity log viewed"],
  AUDIT_EXPORTED: ["Aktivitätsprotokoll exportiert", "Activity log exported"],
  AUDIT_INITIALIZED: [
    "Aktivitätsprotokoll aktiviert",
    "Activity log initialized",
  ],
  PREFERENCE_LANGUAGE_CHANGED: ["Sprache geändert", "Language changed"],
  PAGE_VIEWED: ["Seite geöffnet", "Page opened"],
  READ: ["Teamübersicht eingesehen", "Team overview viewed"],
};
export function auditActionLabel(
  action: string,
  de: boolean,
  fallback?: string,
) {
  return actions[action]?.[de ? 0 : 1] || fallback || action;
}
export function auditEntityLabel(entity: string, de: boolean) {
  const labels: Record<string, [string, string]> = {
    User: ["Konto", "Account"],
    TimeEntry: ["Arbeitszeit", "Attendance"],
    Pharmacy: ["Apotheke", "Pharmacy"],
    Device: ["Terminal", "Terminal"],
    EmployeeRequest: ["Anfrage", "Request"],
    AuditLog: ["Aktivitätsprotokoll", "Activity log"],
    Security: ["Sicherheit", "Security"],
    Navigation: ["Navigation", "Navigation"],
    Preference: ["Einstellung", "Preference"],
    TeamDashboard: ["Teamübersicht", "Team overview"],
  };
  return labels[entity]?.[de ? 0 : 1] || entity;
}
