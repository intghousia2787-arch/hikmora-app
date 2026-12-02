import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  CheckCheck,
  CheckCircle2,
  EyeOff,
  FlaskConical,
  Share2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  ALERT_TRANSLATIONS,
  buildWhatsAppAlertHref,
  createContentAlertObject,
  getAlertNotificationPermission,
  markAllLocalAlertsReviewed,
  markLocalAlertReviewed,
  requestAlertNotifications,
  saveLocalContentAlert,
  triggerBrowserAlertNotification,
} from '../lib/contentAlerts';
import {
  markAllFirestoreContentAlertsReviewed,
  markFirestoreContentAlertReviewed,
  saveContentAlertToFirestore,
} from '../lib/familyService';
import type {
  FamilyDoc,
  ParentContentAlert,
  SupportedLanguage,
} from '../lib/types';

interface ParentAlertsBellButtonProps {
  unreadCount: number;
  onClick: () => void;
  compact?: boolean;
  label?: string;
}

export const ParentAlertsBellButton: React.FC<ParentAlertsBellButtonProps> = ({
  unreadCount,
  onClick,
  compact = false,
  label = 'Alerts',
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Parent Alerts (${unreadCount} unread)`}
      className={`relative inline-flex items-center gap-1.5 rounded-xl transition-colors cursor-pointer ${
        compact
          ? 'px-3 py-2 bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-semibold min-h-[40px]'
          : 'px-3.5 py-2.5 bg-white dark:bg-[#064E3B] border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 text-slate-800 dark:text-[#F8FAFC] hover:border-[#065F46] dark:hover:border-[#F59E0B] text-xs sm:text-sm font-semibold min-h-[44px]'
      }`}
    >
      {unreadCount > 0 ? (
        <BellRing
          className={`w-4 h-4 ${
            compact
              ? 'text-amber-300 animate-pulse'
              : 'text-red-600 dark:text-red-400 animate-pulse'
          }`}
        />
      ) : (
        <Bell
          className={`w-4 h-4 ${
            compact
              ? 'text-emerald-100'
              : 'text-[#065F46] dark:text-[#F59E0B]'
          }`}
        />
      )}
      <span>{label}</span>
      {unreadCount > 0 && (
        <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold tabular-nums leading-none shadow-xs">
          {unreadCount > 99 ? '99+' : unreadCount}
        </span>
      )}
    </button>
  );
};

interface ParentAlertsCenterProps {
  family: FamilyDoc;
  actorUid: string;
  language: SupportedLanguage;
  alerts: ParentContentAlert[];
  onAlertsChanged?: () => void;
}

export const ParentAlertsCenter: React.FC<ParentAlertsCenterProps> = ({
  family,
  actorUid,
  language,
  alerts,
  onAlertsChanged,
}) => {
  const copy = ALERT_TRANSLATIONS[language] || ALERT_TRANSLATIONS.en;
  const [notifPerm, setNotifPerm] = useState<
    NotificationPermission | 'unsupported'
  >(() => getAlertNotificationPermission());
  const [simulating, setSimulating] = useState(false);

  const unreadAlerts = alerts.filter((a) => a.status === 'unread');
  const unreadCount = unreadAlerts.length;

  const handleEnableBrowserAlerts = async () => {
    const result = await requestAlertNotifications();
    setNotifPerm(result);
  };

  const handleMarkReviewed = async (alert: ParentContentAlert) => {
    markLocalAlertReviewed(family.familyCode, alert.id);
    onAlertsChanged?.();
    await markFirestoreContentAlertReviewed(family.familyCode, alert.id);
  };

  const handleMarkAllReviewed = async () => {
    markAllLocalAlertsReviewed(family.familyCode);
    onAlertsChanged?.();
    await markAllFirestoreContentAlertsReviewed(
      family.familyCode,
      unreadAlerts.map((a) => a.id)
    );
  };

  const handleSimulateTestAlert = async () => {
    setSimulating(true);
    try {
      const testAlert = createContentAlertObject({
        family,
        actorUid,
        alertType: 'Unapproved Video / Reels Attempt',
        queryOrTitle: 'https://www.youtube.com/shorts/demo-reel-blocked',
        source: 'Parent Test',
        reason:
          'Parent Mode verification test for Safe Video Vault & Distraction Guard.',
      });
      saveLocalContentAlert(family.familyCode, testAlert);
      triggerBrowserAlertNotification(testAlert, language);
      onAlertsChanged?.();
      await saveContentAlertToFirestore(family, actorUid, testAlert);
    } finally {
      setSimulating(false);
    }
  };

  return (
    <section
      id="parent-alerts-center"
      className={`rounded-3xl border p-6 sm:p-7 shadow-sm space-y-5 transition-colors ${
        unreadCount > 0
          ? 'bg-red-50/40 dark:bg-[#064E3B] border-red-200 dark:border-red-500/45'
          : 'bg-white dark:bg-[#064E3B] border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div
            className={`relative w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              unreadCount > 0
                ? 'bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300'
                : 'bg-emerald-50 dark:bg-[#042F2E] text-[#065F46] dark:text-[#F59E0B]'
            }`}
          >
            {unreadCount > 0 ? (
              <BellRing className="w-6 h-6" />
            ) : (
              <Bell className="w-6 h-6" />
            )}
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[22px] h-[22px] px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center tabular-nums shadow-sm">
                {unreadCount}
              </span>
            )}
          </div>
          <div>
            <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
              {copy.sectionEyebrow}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {copy.sectionTitle}
              </h2>
              {unreadCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[11px] font-bold tabular-nums">
                  {unreadCount} {copy.unreadLabel}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-emerald-100/80 mt-1">
              {copy.sectionSubtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {notifPerm !== 'unsupported' && (
            <button
              type="button"
              disabled={notifPerm === 'granted'}
              onClick={() => void handleEnableBrowserAlerts()}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold min-h-[42px] transition-colors ${
                notifPerm === 'granted'
                  ? 'bg-emerald-50 dark:bg-[#042F2E] border border-emerald-200 dark:border-emerald-700 text-[#065F46] dark:text-emerald-300 cursor-default'
                  : notifPerm === 'denied'
                    ? 'bg-stone-100 dark:bg-[#042F2E] border border-stone-200 dark:border-stone-700 text-slate-500 dark:text-slate-400 cursor-pointer'
                    : 'bg-amber-50 hover:bg-amber-100 dark:bg-[#042F2E] border border-amber-300 dark:border-[#F59E0B]/40 text-amber-950 dark:text-[#F59E0B] cursor-pointer'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              {notifPerm === 'granted'
                ? copy.notificationsEnabled
                : notifPerm === 'denied'
                  ? copy.notificationsBlocked
                  : copy.enableNotifications}
            </button>
          )}

          <button
            type="button"
            disabled={simulating}
            onClick={() => void handleSimulateTestAlert()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-[#042F2E] dark:hover:bg-[#042F2E]/80 border border-stone-200 dark:border-[#F59E0B]/30 text-slate-800 dark:text-[#F8FAFC] text-xs font-semibold min-h-[42px] cursor-pointer disabled:opacity-50"
          >
            <FlaskConical className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F59E0B]" />
            {copy.simulateTestAlert}
          </button>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void handleMarkAllReviewed()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs font-semibold min-h-[42px] cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              {copy.markAllReviewed}
            </button>
          )}
        </div>
      </div>

      {alerts.length === 0 ? (
        <div className="p-6 rounded-2xl bg-[#FAF9F6] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/20 text-center space-y-2">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-[#064E3B] text-[#065F46] dark:text-[#F59E0B] mx-auto flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
            {copy.allClearTitle}
          </p>
          <p className="text-xs text-slate-500 dark:text-emerald-200/80 max-w-md mx-auto">
            {copy.allClearBody}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.slice(0, 15).map((alert) => {
            const isUnread = alert.status === 'unread';
            const isTabLeave = alert.alertType === 'Left Study Tab';
            const localizedType =
              copy.typeLabels[alert.alertType] || alert.alertType;
            const formattedTime = alert.timestamp
              ? new Date(alert.timestamp).toLocaleString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Just now';

            return (
              <article
                key={alert.id}
                className={`p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                  isUnread
                    ? 'bg-white dark:bg-[#042F2E] border-red-200 dark:border-red-500/40 shadow-2xs'
                    : 'bg-[#FAF9F6] dark:bg-[#042F2E]/70 border-stone-200 dark:border-emerald-800/80 opacity-85'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      isUnread
                        ? isTabLeave
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-[#D97706] dark:text-[#F59E0B]'
                          : 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                        : 'bg-emerald-50 dark:bg-[#064E3B] text-[#065F46] dark:text-emerald-300'
                    }`}
                  >
                    {isTabLeave ? (
                      <EyeOff className="w-5 h-5" />
                    ) : isUnread ? (
                      <ShieldAlert className="w-5 h-5" />
                    ) : (
                      <AlertTriangle className="w-5 h-5" />
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-bold ${
                          isUnread
                            ? isTabLeave
                              ? 'text-[#D97706] dark:text-[#F59E0B]'
                              : 'text-red-700 dark:text-red-300'
                            : 'text-slate-700 dark:text-emerald-100'
                        }`}
                      >
                        {localizedType}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          isUnread
                            ? 'bg-red-600 text-white'
                            : 'bg-emerald-100 dark:bg-emerald-900 text-[#065F46] dark:text-emerald-200'
                        }`}
                      >
                        {isUnread ? copy.unreadBadge : copy.reviewedBadge}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400 dark:text-emerald-200/70 tabular-nums">
                        {formattedTime}
                      </span>
                    </div>

                    <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC] break-words">
                      {alert.studentName} · {alert.queryOrTitle}
                    </p>

                    <p className="text-xs text-slate-600 dark:text-emerald-200/80">
                      {copy.sourceLabel}: <strong>{alert.source}</strong>
                      {alert.reason ? ` — ${alert.reason}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={buildWhatsAppAlertHref(alert, language)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-[#064E3B] border border-emerald-200 dark:border-[#F59E0B]/30 text-[#065F46] dark:text-[#F59E0B] text-xs font-semibold min-h-[38px]"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    {copy.sendWhatsApp}
                  </a>

                  {isUnread && (
                    <button
                      type="button"
                      onClick={() => void handleMarkReviewed(alert)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs font-semibold min-h-[38px] cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {copy.markReviewed}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
