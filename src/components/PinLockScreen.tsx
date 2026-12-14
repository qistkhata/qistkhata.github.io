import React, { useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import type { Language } from '../types/models';
import { verifyPin } from '../utils/crypto';

interface PinLockScreenProps {
  lang: Language;
  shopName: string;
  pinHash: string;
  pinSalt: string;
  onUnlock: () => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  lang,
  shopName,
  pinHash,
  pinSalt,
  onUnlock,
}) => {
  const t = getTranslations(lang);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const handleDigit = async (digit: string) => {
    if (checking || pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setError('');

    if (next.length === 4) {
      setChecking(true);
      const ok = await verifyPin(next, pinHash, pinSalt);
      setChecking(false);
      if (ok) {
        onUnlock();
      } else {
        setError(t.pin.wrongPin);
        setPin('');
      }
    }
  };

  const handleBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
    setError('');
  };

  return (
    <div className="min-h-[100dvh] pt-safe pb-safe bg-[#F7F9F8] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl bg-white border border-[#DDE5E1] p-6 text-center">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#0B6B4F] text-white flex items-center justify-center mb-4">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-bold text-[#0F1F1A]">
          <bdi className="bidi-plain">{shopName}</bdi>
        </h1>
        <p className="mt-1 text-sm text-[#4A5D56]">{t.pin.enterSubtitle}</p>

        <div className="flex items-center justify-center gap-4 my-6" dir="ltr">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`w-4 h-4 rounded-full border-2 transition-colors ${
                idx < pin.length
                  ? 'bg-[#0B6B4F] border-[#0B6B4F]'
                  : 'bg-transparent border-[#94A3B8]'
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="mb-4 text-sm font-medium text-[#B91C1C]" role="alert">
            {error}
          </p>
        )}

        <div className="grid grid-cols-3 gap-3" dir="ltr">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="min-h-[56px] rounded-xl border border-[#DDE5E1] bg-[#F7F9F8] text-2xl font-bold font-num text-[#0F1F1A] hover:bg-[#EBF2EE] active:bg-[#0B6B4F] active:text-white transition"
            >
              {d}
            </button>
          ))}
          <div />
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="min-h-[56px] rounded-xl border border-[#DDE5E1] bg-[#F7F9F8] text-2xl font-bold font-num text-[#0F1F1A] hover:bg-[#EBF2EE] active:bg-[#0B6B4F] active:text-white transition"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label={t.pin.backspaceLabel}
            className="min-h-[56px] rounded-xl border border-[#DDE5E1] bg-[#F7F9F8] flex items-center justify-center text-[#4A5D56] hover:bg-[#FEE2E2] hover:text-[#B91C1C] transition"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
};
