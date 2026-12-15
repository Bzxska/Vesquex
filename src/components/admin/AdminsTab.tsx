import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BOOTSTRAPPED_ADMINS } from '../../data/seedData';
import { addAdminUser, removeAdminUser } from '../../lib/firestoreService';

export function AdminsTab() {
  const { adminRecords, user } = useStore();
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
      setFeedback('Delegated admin added to /admins/{uid}.');
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Failed to add admin.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (targetUid: string) => {
    setFeedback(null);
    try {
      await removeAdminUser(targetUid);
      setFeedback(`Removed admin ${targetUid}.`);
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Failed to remove admin.');
    }
  };

  return (
    <div className="flex flex-col gap-6 text-xs">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#121211]">
          Admin Access Management
        </h2>
        <p className="text-xs text-[#5E5C56]">
          Bootstrapped owners plus delegated administrators stored in `/admins/{'{uid}'}`.
        </p>
      </div>

      {feedback && (
        <div className="p-3 bg-[#EFECE6] border border-[#DCDAD3] font-medium text-[#121211]">
          {feedback}
        </div>
      )}

      {/* Bootstrapped Admins */}
      <section className="bg-[#FFFFFF] border border-[#DCDAD3] p-5 flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-[#121211]">Bootstrapped Owners</h3>
        <p className="text-[#5E5C56]">
          Always authorized when signed in with a verified Google account.
        </p>
        <ul className="mt-2 divide-y divide-[#EAE8E1] border border-[#EAE8E1]">
          {BOOTSTRAPPED_ADMINS.map((addr) => (
            <li key={addr} className="px-3 py-2.5 flex items-center justify-between font-mono">
              <span className="text-[#121211]">{addr}</span>
              <span className="text-[#5E5C56]">owner · bootstrapped</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Delegated Admins */}
      <section className="bg-[#FFFFFF] border border-[#DCDAD3] p-5 flex flex-col gap-4">
        <h3 className="text-sm font-semibold text-[#121211]">
          Delegated Admins ({adminRecords.length})
        </h3>

        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            required
            value={uid}
            onChange={(e) => setUid(e.target.value)}
            placeholder="Firebase Auth UID"
            className="sm:col-span-4 px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3] font-mono"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@vesquex.mn"
            className="sm:col-span-4 px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3]"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as 'admin' | 'owner')}
            className="sm:col-span-2 px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3]"
          >
            <option value="admin">admin</option>
            <option value="owner">owner</option>
          </select>
          <button
            type="submit"
            disabled={saving}
            className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 bg-[#121211] text-[#F7F6F3] font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Grant</span>
          </button>
        </form>

        {adminRecords.length === 0 ? (
          <p className="text-[#5E5C56] py-3">No delegated admins configured yet.</p>
        ) : (
          <div className="divide-y divide-[#EAE8E1] border border-[#EAE8E1]">
            {adminRecords.map((rec) => (
              <div key={rec.uid} className="px-3 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#121211]">{rec.email}</p>
                  <p className="font-mono text-[11px] text-[#5E5C56]">
                    UID: {rec.uid} · role: {rec.role}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={rec.uid === user?.uid}
                  onClick={() => void handleRemove(rec.uid)}
                  className="p-1.5 text-[#B8292F] hover:bg-[#FDF2F2] disabled:opacity-30 cursor-pointer"
                  aria-label={`Remove admin ${rec.email}`}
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
