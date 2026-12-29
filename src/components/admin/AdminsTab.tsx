import React, { useState } from 'react';
import { Check, Eye, Plus, Shield, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BOOTSTRAPPED_ADMINS } from '../../data/seedData';
import { addAdminUser, removeAdminUser, updateAdminRole } from '../../lib/firestoreService';
import type { AdminRecord, AdminRole } from '../../types/vesquex';
import { tx } from '../../utils/i18n';

export function AdminsTab() {
  const { lang, adminRecords, user, canEditAdmin, isOwner } = useStore();
  const [uid, setUid] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminRole>('viewer');
  const [saving, setSaving] = useState(false);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  if (!canEditAdmin) {
    return (
      <div className="y2k-space-panel border border-white/15 p-6 text-xs text-[#9D9FAA]">
        {tx(
          lang,
          'Энэ хэсгийг зөвхөн засварлах эрхтэй админ болон эзэмшигч удирдах боломжтой.',
          'Only admins and owners can manage access.',
        )}
      </div>
    );
  }

  const roleLabel = (r: AdminRole) => {
    if (r === 'owner') return tx(lang, 'Эзэмшигч', 'Owner');
    if (r === 'admin') return tx(lang, 'Админ', 'Admin');
    return tx(lang, 'Харагч (зөвхөн үзэх)', 'Viewer (read-only)');
  };

  const roleShortBadge = (r: AdminRole) => {
    if (r === 'owner') {
      return {
        label: tx(lang, 'ЭЗЭМШИГЧ', 'OWNER'),
        cls: 'border-[#9C92FF]/50 bg-[#1B1738] text-[#C8C2FF]',
      };
    }
    if (r === 'admin') {
      return {
        label: tx(lang, 'АДМИН', 'ADMIN'),
        cls: 'border-[#1F4A33] bg-[#0E1A14] text-[#34D399]',
      };
    }
    return {
      label: tx(lang, 'ХАРАГЧ', 'VIEWER'),
      cls: 'border-white/20 bg-white/[0.06] text-[#C8CAD6]',
    };
  };

  const canManageRecord = (rec: AdminRecord) => {
    if (rec.uid === user?.uid) return false;
    if (rec.role === 'owner' && !isOwner) return false;
    return true;
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUid = uid.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanUid || !cleanEmail) return;
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
      setFeedback({
        type: 'error',
        text: tx(
          lang,
          'Firebase Auth UID нь зөвхөн үсэг, тоо, _ болон - тэмдэгттэй байх ёстой.',
          'Firebase Auth UID can only contain letters, numbers, underscores, and hyphens.',
        ),
      });
      return;
    }
    if (role === 'owner' && !isOwner) {
      setFeedback({
        type: 'error',
        text: tx(
          lang,
          'Зөвхөн эзэмшигч өөр эзэмшигч нэмэх боломжтой.',
          'Only an owner can grant the Owner role.',
        ),
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      await addAdminUser(cleanUid, cleanEmail, role);
      setUid('');
      setEmail('');
      setRole('viewer');
      setFeedback({
        type: 'success',
        text: tx(
          lang,
          `${cleanEmail} хаягт "${roleLabel(role)}" эрх амжилттай олголоо.`,
          `Granted ${roleLabel(role)} access to ${cleanEmail}.`,
        ),
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : tx(lang, 'Эрх нэмэхэд алдаа гарлаа.', 'Failed to add access record.'),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChangeRole = async (rec: AdminRecord, nextRole: AdminRole) => {
    if (!canManageRecord(rec) || rec.role === nextRole) return;
    if (nextRole === 'owner' && !isOwner) return;
    setUpdatingUid(rec.uid);
    setFeedback(null);
    try {
      await updateAdminRole(rec.uid, nextRole);
      setFeedback({
        type: 'success',
        text: tx(
          lang,
          `${rec.email} хаягийн эрхийг "${roleLabel(nextRole)}" болгож шинэчиллээ.`,
          `Updated ${rec.email} to ${roleLabel(nextRole)}.`,
        ),
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : tx(lang, 'Эрх шинэчлэхэд алдаа гарлаа.', 'Failed to update role.'),
      });
    } finally {
      setUpdatingUid(null);
    }
  };

  const handleRemove = async (rec: AdminRecord) => {
    if (!canManageRecord(rec)) return;
    setUpdatingUid(rec.uid);
    setFeedback(null);
    try {
      await removeAdminUser(rec.uid);
      setConfirmRemoveUid(null);
      setFeedback({
        type: 'success',
        text: tx(
          lang,
          `${rec.email} хаягийн хандах эрхийг хаслаа.`,
          `Removed access for ${rec.email}.`,
        ),
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : tx(lang, 'Эрхийг хасаж чадсангүй.', 'Could not remove access.'),
      });
    } finally {
      setUpdatingUid(null);
    }
  };

  const bootstrappedEmail = (user?.email ?? '').toLowerCase();
  const showPrimaryOwnerRow =
    isOwner &&
    BOOTSTRAPPED_ADMINS.includes(bootstrappedEmail) &&
    !adminRecords.some((r) => r.uid === user?.uid);

  return (
    <div className="flex flex-col gap-6 text-xs text-[#F2F3F7]">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#FFFFFF]">
          {tx(lang, 'Хандалтын удирдлага', 'Access Management')}
        </h2>
        <p className="text-xs text-[#9D9FAA] mt-1">
          {tx(
            lang,
            'Админ нэмэх, хасах эсвэл юу ч өөрчилж чадахгүй зөвхөн харах эрхтэй хэрэглэгч олгоно.',
            'Add or remove admins, or grant read-only viewer access to the admin dashboard.',
          )}
        </p>
      </div>

      {/* Role Legend */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="y2k-space-panel border border-white/15 p-3.5 flex flex-col gap-1">
          <div className="inline-flex items-center gap-1.5 text-[#C8CAD6] font-semibold">
            <Eye className="w-3.5 h-3.5" />
            <span>{tx(lang, 'Харагч (Read-only)', 'Viewer (Read-only)')}</span>
          </div>
          <p className="text-[11px] text-[#9D9FAA] leading-relaxed">
            {tx(
              lang,
              'Шинжилгээ, ашиг, захиалга, каталог болон тохиргоог зөвхөн харна. Засах, устгах, нэмэх боломжгүй.',
              'Can view analytics, profit, orders, catalog, and settings. Cannot edit, add, or delete anything.',
            )}
          </p>
        </div>
        <div className="y2k-space-panel border border-[#1F4A33] p-3.5 flex flex-col gap-1">
          <div className="inline-flex items-center gap-1.5 text-[#34D399] font-semibold">
            <Shield className="w-3.5 h-3.5" />
            <span>{tx(lang, 'Админ', 'Admin')}</span>
          </div>
          <p className="text-[11px] text-[#9D9FAA] leading-relaxed">
            {tx(
              lang,
              'Бүтээгдэхүүн, захиалга, тохиргоог засварлах болон админ/харагч нэмэх, хасах боломжтой.',
              'Can edit products, orders, and settings, and manage Admin and Viewer accounts.',
            )}
          </p>
        </div>
        <div className="y2k-space-panel border border-[#9C92FF]/40 p-3.5 flex flex-col gap-1">
          <div className="inline-flex items-center gap-1.5 text-[#C8C2FF] font-semibold">
            <Shield className="w-3.5 h-3.5" />
            <span>{tx(lang, 'Эзэмшигч', 'Owner')}</span>
          </div>
          <p className="text-[11px] text-[#9D9FAA] leading-relaxed">
            {tx(
              lang,
              'Бүрэн эрхтэй. Бусад эзэмшигчдийг нэмэх, өөрчлөх эсвэл хасах боломжтой.',
              'Full access, including adding, editing, or removing other owners.',
            )}
          </p>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`p-3 border font-medium flex items-center gap-2 ${
            feedback.type === 'error'
              ? 'bg-[#1D0E12] border-[#52222A] text-[#FF8A95]'
              : 'bg-[#0E1A14] border-[#1F4A33] text-[#34D399]'
          }`}
        >
          {feedback.type === 'success' && <Check className="w-3.5 h-3.5 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Add User Form */}
      <section className="y2k-space-panel border border-white/15 p-5 flex flex-col gap-4">
        <div>
          <h3 className="text-sm font-semibold text-[#FFFFFF]">
            {tx(lang, 'Шинэ хандалт олгох', 'Grant New Access')}
          </h3>
          <p className="text-[11px] text-[#9D9FAA] mt-0.5">
            {tx(
              lang,
              'Шинэ хэрэглэгч эхлээд Google бүртгэлээрээ нэвтэрч профайл эсвэл энэ хуудаснаас Account ID (UID)-аа хуулж танд илгээнэ.',
              'Ask the person to sign in with Google once, then copy and send you their Account ID (UID) from their Profile dialog.',
            )}
          </p>
        </div>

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
            placeholder={tx(lang, 'Google имэйл хаяг', 'Google email address')}
            className="sm:col-span-3 px-3 py-2 bg-[#040407] border border-white/15 text-[#FFFFFF] placeholder:text-[#686A78] focus:outline-none focus:border-[#FFFFFF]"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as AdminRole)}
            aria-label={tx(lang, 'Хандах эрхийн түвшин', 'Access role')}
            className="sm:col-span-3 px-3 py-2 bg-[#040407] border border-white/15 text-[#FFFFFF] focus:outline-none focus:border-[#FFFFFF]"
          >
            <option value="viewer">{tx(lang, 'Харагч (зөвхөн үзэх)', 'Viewer (read-only)')}</option>
            <option value="admin">{tx(lang, 'Админ (засварлах)', 'Admin (full edit)')}</option>
            {isOwner && <option value="owner">{tx(lang, 'Эзэмшигч', 'Owner')}</option>}
          </select>
          <button
            type="submit"
            disabled={saving}
            className="y2k-chamfer y2k-chrome-btn sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 font-bold disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{saving ? tx(lang, 'Нэмж...', 'Adding...') : tx(lang, 'Эрх олгох', 'Grant Access')}</span>
          </button>
        </form>
      </section>

      {/* Authorized List */}
      <section className="y2k-space-panel border border-white/15 p-5 flex flex-col gap-4">
        <h3 className="text-sm font-semibold text-[#FFFFFF]">
          {tx(lang, 'Эрх бүхий хэрэглэгчид', 'Authorized Users')} ({adminRecords.length + (showPrimaryOwnerRow ? 1 : 0)})
        </h3>

        {adminRecords.length === 0 && !showPrimaryOwnerRow ? (
          <p className="text-[#9899A6] py-3">
            {tx(
              lang,
              'Нэмэлт админ эсвэл харагч хараахан бүртгэгдээгүй байна.',
              'No additional admins or viewers configured yet.',
            )}
          </p>
        ) : (
          <div className="divide-y divide-[#181822] border border-[#1E1E29]">
            {showPrimaryOwnerRow && user && (
              <div className="px-3.5 py-3 bg-[#09090D] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-[#F2F3F7] truncate">{user.email}</p>
                    <span className="px-1.5 py-0.5 border border-[#9C92FF]/50 bg-[#1B1738] text-[#C8C2FF] font-mono text-[10px]">
                      {tx(lang, 'ҮНДСЭН ЭЗЭМШИГЧ', 'PRIMARY OWNER')}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-[#9899A6] mt-0.5">
                    UID: {user.uid}
                  </p>
                </div>
                <span className="text-[11px] text-[#7D7F8E]">
                  {tx(lang, 'Устгах боломжгүй', 'Protected')}
                </span>
              </div>
            )}

            {adminRecords.map((rec) => {
              const badge = roleShortBadge(rec.role);
              const editable = canManageRecord(rec);
              const isBusy = updatingUid === rec.uid;

              return (
                <div
                  key={rec.uid}
                  className="px-3.5 py-3 bg-[#09090D] flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-[#F2F3F7] truncate">{rec.email}</p>
                      <span className={`px-1.5 py-0.5 border font-mono text-[10px] ${badge.cls}`}>
                        {badge.label}
                      </span>
                      {rec.uid === user?.uid && (
                        <span className="text-[10px] font-mono text-[#7D7F8E]">
                          ({tx(lang, 'та', 'you')})
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-[11px] text-[#9899A6] mt-0.5 break-all">
                      UID: {rec.uid}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {editable ? (
                      <>
                        <select
                          value={rec.role}
                          disabled={isBusy}
                          onChange={(e) => void handleChangeRole(rec, e.target.value as AdminRole)}
                          aria-label={tx(lang, `${rec.email}-ийн эрх солих`, `Change role for ${rec.email}`)}
                          className="px-2.5 py-1.5 bg-[#040407] border border-white/15 text-[11px] text-[#FFFFFF] disabled:opacity-50 focus:outline-none focus:border-[#FFFFFF]"
                        >
                          <option value="viewer">{tx(lang, 'Харагч', 'Viewer')}</option>
                          <option value="admin">{tx(lang, 'Админ', 'Admin')}</option>
                          {(isOwner || rec.role === 'owner') && (
                            <option value="owner">{tx(lang, 'Эзэмшигч', 'Owner')}</option>
                          )}
                        </select>

                        {confirmRemoveUid === rec.uid ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleRemove(rec)}
                              className="px-2.5 py-1.5 bg-[#FF4D5E] text-[#070709] text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                            >
                              {tx(lang, 'Хасах', 'Confirm')}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmRemoveUid(null)}
                              className="px-2 py-1.5 border border-white/20 text-[11px] text-[#9D9FAA] hover:text-[#FFFFFF] cursor-pointer"
                            >
                              {tx(lang, 'Болих', 'Cancel')}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmRemoveUid(rec.uid)}
                            className="p-1.5 text-[#FF4D5E] hover:bg-[#1D0E12] disabled:opacity-30 cursor-pointer"
                            aria-label={tx(lang, `${rec.email}-г хасах`, `Remove ${rec.email}`)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="text-[11px] text-[#7D7F8E]">
                        {rec.uid === user?.uid
                          ? tx(lang, 'Таны бүртгэл', 'Current user')
                          : tx(lang, 'Зөвхөн эзэмшигч', 'Owner only')}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
