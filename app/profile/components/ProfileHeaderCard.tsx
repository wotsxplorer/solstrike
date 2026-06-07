"use client";

/**
 * Profile header: avatar (with upload control), inline-editable display name +
 * tag, and the short wallet. Mutations call updateProfile / uploadAvatar from
 * the economy client, then refresh the SWR profile so the header balance pills
 * and everything else stay in sync.
 */

import { useRef, useState } from "react";
import { mutate as globalMutate } from "swr";
import {
  updateProfile,
  uploadAvatar,
  type ProfileSnapshot,
} from "@/app/lib/economy-client";
import { ECONOMY_KEYS } from "@/app/world-cup/components/use-economy";
import { ACCENT, Card } from "./ui";

const AVATAR_PLACEHOLDER = "/goal-point.webp";
const MAX_LEN = 24;

function shortWallet(addr: string): string {
  return addr.length > 10 ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : addr;
}

export function ProfileHeaderCard({
  profile,
  onMutated,
}: {
  profile: ProfileSnapshot;
  onMutated: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.username ?? "");
  const [tag, setTag] = useState(profile.tag ?? "");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const refresh = () => {
    globalMutate(ECONOMY_KEYS.profile);
    onMutated();
  };

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;
    setError("");

    if (!file.type.startsWith("image/")) {
      setError("Avatar must be an image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Avatar must be 2MB or smaller.");
      return;
    }

    setUploading(true);
    const res = await uploadAvatar(file);
    setUploading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    refresh();
  }

  function startEdit() {
    setName(profile.username ?? "");
    setTag(profile.tag ?? "");
    setError("");
    setEditing(true);
  }

  async function save() {
    setSaving(true);
    setError("");
    const res = await updateProfile({
      username: name.trim(),
      tag: tag.trim(),
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setEditing(false);
    refresh();
  }

  const displayName =
    profile.username && profile.username.length > 0
      ? profile.username
      : "Unnamed degen";

  return (
    <Card className="p-5 md:p-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        {/* Avatar + upload */}
        <div className="relative shrink-0">
          <div className="h-20 w-20 overflow-hidden rounded-full border border-[#1e1e1c] bg-[#151513]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={profile.pfpUrl || AVATAR_PLACEHOLDER}
              alt="Avatar"
              width={80}
              height={80}
              className="h-full w-full object-cover"
              style={{ width: "100%", height: "100%" }}
            />
          </div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#0e0e0c] text-[12px] font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: ACCENT }}
            aria-label="Upload avatar"
            title="Upload avatar"
          >
            {uploading ? "…" : "✎"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onPickFile}
          />
        </div>

        {/* Identity */}
        <div className="min-w-0 flex-1">
          {editing ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={name}
                  maxLength={MAX_LEN}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Display name"
                  className="w-full rounded-md border border-[#1e1e1c] bg-black/40 px-3 py-2 text-[15px] font-bold text-[#f0f0eb] outline-none focus:border-[#424240]"
                />
                <input
                  value={tag}
                  maxLength={MAX_LEN}
                  onChange={(e) => setTag(e.target.value)}
                  placeholder="Tag (e.g. degen)"
                  className="w-full rounded-md border border-[#1e1e1c] bg-black/40 px-3 py-2 text-[14px] text-[#f0f0eb] outline-none focus:border-[#424240] sm:max-w-[180px]"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  className="rounded-md px-4 py-1.5 text-[12px] font-bold uppercase tracking-[0.1em] text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: ACCENT }}
                >
                  {saving ? "Saving…" : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setError("");
                  }}
                  disabled={saving}
                  className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#9a9a92] transition-colors hover:text-[#f0f0eb] disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-condensed text-3xl font-black uppercase leading-none tracking-tight text-[#f0f0eb]">
                  {displayName}
                </h1>
                {profile.tag ? (
                  <span
                    className="rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em]"
                    style={{ color: ACCENT, borderColor: "rgba(236,0,0,0.45)" }}
                  >
                    {profile.tag}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={startEdit}
                  className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#9a9a92] underline-offset-2 transition-colors hover:text-[#f0f0eb] hover:underline"
                >
                  Edit
                </button>
              </div>
              <span className="w-fit rounded border border-[#1e1e1c] bg-black/30 px-2.5 py-1 font-mono text-[12px] font-semibold text-[#9a9a92]">
                {shortWallet(profile.wallet)}
              </span>
            </div>
          )}

          {error ? (
            <p className="mt-2 text-[12px]" style={{ color: ACCENT }}>
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
