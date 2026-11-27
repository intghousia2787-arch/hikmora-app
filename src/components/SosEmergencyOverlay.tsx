import React from 'react';
import { AlertTriangle, MapPin, ShieldAlert } from 'lucide-react';
import { PinPadModal } from './PinPadModal';
import type { FamilyDoc } from '../lib/types';

interface SosEmergencyOverlayProps {
  family: FamilyDoc;
  onDismissWithPin: () => Promise<void>;
}

export const SosEmergencyOverlay: React.FC<SosEmergencyOverlayProps> = ({
  family,
  onDismissWithPin,
}) => {
  const hasCoords =
    family.lastLocationLat !== 0 || family.lastLocationLng !== 0;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="SOS Emergency Active"
      className="fixed inset-0 z-50 bg-red-950 text-white overflow-y-auto p-5 flex items-center justify-center"
    >
      <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center py-6">
        {/* Left Alert Status */}
        <div className="lg:col-span-6 space-y-5">
          <div className="inline-flex items-center gap-2.5 text-red-200 text-sm font-semibold">
            <AlertTriangle className="w-5 h-5 text-amber-300" />
            <span>RED ALERT ACTIVE · PARENT NOTIFIED</span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white leading-tight [text-wrap:balance]">
            Emergency SOS sent to {family.parentName}
          </h1>

          <p className="text-sm sm:text-base text-red-100 leading-relaxed">
            Your Parent’s Safety Shield has switched to RED ALERT in real time
            with your live location coordinates. Stay calm and wait in a safe
            place.
          </p>

          <div className="p-5 rounded-2xl bg-red-900/70 border border-red-700/80 space-y-3">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-red-200">
                  Live GPS Coordinates Transmitted
                </p>
                <p className="font-mono text-base font-semibold text-white tabular-nums mt-0.5">
                  {hasCoords
                    ? `${family.lastLocationLat.toFixed(5)}, ${family.lastLocationLng.toFixed(5)}`
                    : 'Waiting for GPS lock...'}
                </p>
                {family.sosTriggeredAt && (
                  <p className="text-xs text-red-200/80 mt-1">
                    Triggered at{' '}
                    {new Date(family.sosTriggeredAt).toLocaleTimeString()}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-black/25 border border-white/10 flex items-start gap-3 text-xs text-red-100/90">
            <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <p>
              This screen can only be dismissed by entering your Parent’s
              4-digit Security PIN. For immediate life-threatening emergencies,
              always contact your local emergency services directly.
            </p>
          </div>
        </div>

        {/* Right Parent PIN Unlock Pad */}
        <div className="lg:col-span-6 flex justify-center">
          <PinPadModal
            embedded
            title="Enter Parent PIN"
            subtitle="Only your Parent’s 4-digit PIN can dismiss SOS Emergency"
            familyCode={family.familyCode}
            pinHash={family.pinHash}
            accentVariant="danger"
            onSuccess={onDismissWithPin}
          />
        </div>
      </div>
    </div>
  );
};
