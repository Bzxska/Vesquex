import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BOOTSTRAPPED_ADMINS } from '../../data/seedData';
import { addAdminUser, removeAdminUser } from '../../lib/firestoreService';
import { tx } from '../../utils/i18n';

export function AdminsTab() {
  const { lang, adminRecords, user } = useStore();
  const [uid, setUid] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'admin' | 'owner'>('admin');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid.trim() || !email.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      await addAdminUser(uid.trim(), email.trim(), role);
      setUid('');
      setEmail('');
      setFeedback(
        tx(lang, 'Хандалтын эрхийг амжилттай нэмлээ.', 'Access record saved.'),
      );
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Эрх нэмэхэд алдаа гарлаа.', 'Failed to add access record.'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (targetUid: string) => {
    setFeedback(null);
    try {
      await removeAdminUser(targetUid);
      setFeedback(
        tx(lang, `${targetUid} эрхийг хаслаа.`, `Removed access for ${targetUid}.`),
      );
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Эрхийг хасаж чадсангүй.', 'Could not remove access.'),
      );
    }
  };

  return (
    <div className="flex flex-col gap-6 text-xs text-[#F2F3F7]">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#FFFFFF]">
          {tx(lang, 'Хандалтын удирдлага', 'Access Management')}
        </h2>
        <p className="text-xs text-[#9D9FAA]">
          {tx(
            lang,
            'Үндсэн эзэмшигчид болон `/admins/{uid}` бүртгэлд хандалт авсан хэрэглэгчид.',
            'Bootstrapped primary owners and authorized operators stored in `/admins/{uid}`.',
          )}
        </p>
      </div>

      {feedback && (
        <div className="p-3 bg-white/[0.06] border border-white/20 font-medium text-[#FFFFFF]">
          {feedback}
        </div>
      )}

      {/* Bootstrapped Owners */}
      <section className="y2k-space-panel border border-white/15 p-5 flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-[#F2F3F7]">
          {tx(lang, 'Үндсэн эзэмшигчид', 'Bootstrapped Owners')}
        </h3>
        <p className="text-[#9899A6]">
          {tx(
            lang,
            'Баталгаажсан Google хаягаараа нэвтрэх бүрд удирдлагын эрх шууд олгогдоно.',
            'Always authorized when signed in with a verified Google account.',
          )}
        </p>
        <ul className="mt-2 divide-y divide-[#181822] border border-[#1E1E29]">
          {BOOTSTRAPPED_ADMINS.map((addr) => (
            <li
              key={addr}
              className="px-3 py-2.5 bg-[#09090D] flex items-center justify-between font-mono"
            >
              <span className="text-[#F2F3F7]">{addr}</span>
              <span className="text-[#34D399]">
                {tx(lang, 'эзэмшигч · үндсэн', 'owner · bootstrapped')}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Authorized Operators */}
      <section className="y2k-space-panel border border-white/15 p-5 flex flex-col gap-4">
        <h3 className="text-sm font-semibold text-[#FFFFFF]">
          {tx(lang, 'Эрх бүхий хэрэглэгчид', 'Authorized Operators')} ({adminRecords.length})
        </h3>

        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            required
            value={uid}
            onChange={(e) => setUid(e.target.value)}
            placeholder="Firebase Auth UID"
            className="sm:col-span-4 px-3 py-2 bg-[#040407] border border-white/15 text-[#FFFFFF] placeholder:text-[#686A78] font-mono focus:outline-none focus:border-[#FFFFFF]"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="manager@vesquex.mn"
            className="sm:col-span-4 px-3 py-2 bg-[#040407] border border-white/15 text-[#FFFFFF] placeholder:text-[#686A78] focus:outline-none focus:border-[#FFFFFF]"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as 'admin' | 'owner')}
            className="sm:col-span-2 px-3 py-2 bg-[#040407] border border-white/15 text-[#FFFFFF] focus:outline-none focus:border-[#FFFFFF]"
          >
            <option value="admin">{tx(lang, 'менежер', 'manager')}</option>
            <option value="owner">{tx(lang, 'эзэмшигч', 'owner')}</option>
          </select>
          <button
            type="submit"
            disabled={saving}
            className="y2k-chamfer y2k-chrome-btn sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tx(lang, 'Эрх олгох', 'Grant Access')}</span>
          </button>
        </form>

        {adminRecords.length === 0 ? (
          <p className="text-[#9899A6] py-3">
            {tx(
              lang,
              'Томилогдсон хэрэглэгч хараахан бүртгэгдээгүй байна.',
              'No additional operators configured yet.',
            )}
          </p>
        ) : (
          <div className="divide-y divide-[#181822] border border-[#1E1E29]">
            {adminRecords.map((rec) => (
              <div
                key={rec.uid}
                className="px-3 py-2.5 bg-[#09090D] flex items-center justify-between gap-2"
              >
                <div>
                  <p className="font-semibold text-[#F2F3F7]">{rec.email}</p>
                  <p className="font-mono text-[11px] text-[#9899A6]">
                    UID: {rec.uid} · {tx(lang, 'эрх:', 'role:')}{' '}
                    {rec.role === 'owner'
                      ? tx(lang, 'эзэмшигч', 'owner')
                      : tx(lang, 'менежер', 'manager')}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={rec.uid === user?.uid}
                  onClick={() => void handleRemove(rec.uid)}
                  className="p-1.5 text-[#FF4D5E] hover:bg-[#1D0E12] disabled:opacity-30 cursor-pointer"
                  aria-label={tx(lang, `${rec.email}-г хасах`, `Remove ${rec.email}`)}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
