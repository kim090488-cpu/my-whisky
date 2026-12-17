"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { createDistillery, updateDistillery } from "@/lib/contribute/actions";
import { COUNTRY_LABEL } from "@/lib/format";
import type { WhiskyCountry, DistilleryStatus } from "@/types/database";

const STATUS_KEYS: DistilleryStatus[] = ["active", "silent", "closed", "demolished", "planned"];

export type DistilleryFormDefaults = {
  name: string;
  name_kr: string | null;
  country: WhiskyCountry;
  region: string | null;
  status: DistilleryStatus;
  founded_year: number | null;
  closed_year: number | null;
  website: string | null;
  description: string | null;
};

export function DistilleryForm({
  distilleryId,
  defaults,
}: {
  distilleryId?: string;
  defaults?: DistilleryFormDefaults;
}) {
  const t = useTranslations("contribute.distillery.form");
  const tStatus = useTranslations("contribute.distillery.status");
  const isEdit = Boolean(distilleryId);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [country, setCountry] = useState<WhiskyCountry>(defaults?.country ?? "scotland");

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = isEdit && distilleryId
        ? await updateDistillery(distilleryId, fd)
        : await createDistillery(fd);
      if (res?.error) setError(res.error);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <Field label={t("nameLabel")} required>
        <input
          name="name"
          required
          maxLength={100}
          defaultValue={defaults?.name ?? ""}
          className={fieldCls}
          placeholder={t("namePlaceholder")}
        />
      </Field>

      <Field label={t("nameKrLabel")} hint={t("nameKrHint")}>
        <input
          name="name_kr"
          maxLength={100}
          defaultValue={defaults?.name_kr ?? ""}
          className={fieldCls}
          placeholder={t("nameKrPlaceholder")}
        />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label={t("countryLabel")} required>
          <select
            name="country"
            value={country}
            onChange={(e) => setCountry(e.target.value as WhiskyCountry)}
            className={fieldCls}
          >
            {(Object.keys(COUNTRY_LABEL) as WhiskyCountry[]).map((c) => (
              <option key={c} value={c}>{COUNTRY_LABEL[c]}</option>
            ))}
          </select>
        </Field>
        <Field label={t("regionLabel")} hint={t("regionHint")}>
          <input
            name="region"
            maxLength={50}
            defaultValue={defaults?.region ?? ""}
            className={fieldCls}
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field label={t("statusLabel")}>
          <select name="status" defaultValue={defaults?.status ?? "active"} className={fieldCls}>
            {STATUS_KEYS.map((s) => (
              <option key={s} value={s}>{tStatus(s)}</option>
            ))}
          </select>
        </Field>
        <Field label={t("foundedLabel")}>
          <input
            name="founded_year"
            type="number"
            min={1500}
            max={new Date().getFullYear() + 1}
            defaultValue={defaults?.founded_year ?? ""}
            className={fieldCls}
          />
        </Field>
      </div>

      {isEdit && (
        <Field label={t("closedLabel")} hint={t("closedHint")}>
          <input
            name="closed_year"
            type="number"
            min={1500}
            max={new Date().getFullYear() + 1}
            defaultValue={defaults?.closed_year ?? ""}
            className={fieldCls}
          />
        </Field>
      )}

      <Field label={t("websiteLabel")}>
        <input
          name="website"
          type="url"
          defaultValue={defaults?.website ?? ""}
          placeholder="https://..."
          className={fieldCls}
        />
      </Field>

      <Field label={t("descriptionLabel")} hint={t("descriptionHint")}>
        <textarea
          name="description"
          rows={5}
          maxLength={2000}
          defaultValue={defaults?.description ?? ""}
          className={fieldCls}
        />
      </Field>

      {error && <p className="text-sm text-red-300">{error}</p>}

      <div className="flex gap-3 border-t border-neutral-900 pt-5">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-amber-400 px-5 py-2 text-sm font-medium text-neutral-950 hover:bg-amber-300 disabled:opacity-50"
        >
          {pending ? t("saving") : isEdit ? t("saveEdit") : t("submit")}
        </button>
      </div>
    </form>
  );
}

const fieldCls =
  "w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none";

function Field({
  label, hint, required, children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <div className="mb-1 flex items-baseline gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-neutral-400">
          {label}{required && <span className="text-amber-400">*</span>}
        </span>
        {hint && <span className="text-[10px] text-neutral-600">{hint}</span>}
      </div>
      {children}
    </label>
  );
}
