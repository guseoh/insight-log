"use client";

/**
 * 서재 화면에서 커스텀 카테고리를 추가·삭제하는 접이식 관리 패널 컴포넌트.
 * 생성 실패 시 사용자가 입력한 이름과 색상을 보존하고 오류 안내를 표시한다.
 */

import { useState, type FormEvent } from "react";
import { ApiError, createCategory, deleteCategory } from "@/lib/api/client";
import type { CategoryItem } from "@/lib/api/types";

const COLOR_PRESETS = [
  "#2563EB",
  "#059669",
  "#7C3AED",
  "#DC2626",
  "#D97706",
  "#0891B2",
] as const;

interface CategoryManagerPanelProps {
  categories: CategoryItem[];
  onChanged: (next: CategoryItem[], deletedId?: string) => void;
}

export function CategoryManagerPanel({ categories, onChanged }: CategoryManagerPanelProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [colorHex, setColorHex] = useState<string>(COLOR_PRESETS[0]);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMessage("카테고리 이름을 입력해 주세요.");
      return;
    }
    setBusy(true);
    setErrorMessage(null);
    try {
      const created = await createCategory({
        name: trimmed,
        colorHex,
        sortOrder: categories.length + 1,
      });
      onChanged([...categories, created]);
      setName("");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : "카테고리를 추가하지 못했습니다.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (categoryId: string) => {
    setBusy(true);
    setErrorMessage(null);
    try {
      await deleteCategory(categoryId);
      onChanged(
        categories.filter((item) => item.id !== categoryId),
        categoryId,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : "카테고리를 삭제하지 못했습니다.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--ink-secondary)]">
          커스텀 카테고리 ({categories.length})
        </span>
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--ink-secondary)] hover:bg-zinc-50 hover:text-[var(--ink-primary)]"
        >
          {open ? "관리 닫기" : "카테고리 관리"}
        </button>
      </div>

      {open ? (
        <div className="mt-3 space-y-3 border-t border-[var(--border-subtle)] pt-3">
          <form onSubmit={(event) => void handleCreate(event)} className="space-y-2.5">
            <div className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor="category-name-input" className="sr-only">
                새 카테고리 이름
              </label>
              <input
                id="category-name-input"
                type="text"
                maxLength={50}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="새 카테고리 이름 (예: 심리학)"
                className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-zinc-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="shrink-0 rounded-xl bg-[var(--accent-ink)] px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                추가
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="카테고리 색상">
              {COLOR_PRESETS.map((hex) => {
                const selected = colorHex === hex;
                return (
                  <button
                    key={hex}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={`색상 ${hex}`}
                    onClick={() => setColorHex(hex)}
                    style={{ backgroundColor: hex }}
                    className={`h-6 w-6 rounded-full transition-transform ${
                      selected ? "scale-110 ring-2 ring-zinc-900 ring-offset-2" : "opacity-80 hover:opacity-100"
                    }`}
                  />
                );
              })}
            </div>
          </form>

          {errorMessage ? (
            <p role="alert" className="text-xs text-red-700">
              {errorMessage}
            </p>
          ) : null}

          {categories.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <li
                  key={category.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-2.5 py-1 text-xs text-[var(--ink-primary)]"
                >
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: category.colorHex }}
                  />
                  <span>{category.name}</span>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`${category.name} 삭제`}
                    onClick={() => void handleDelete(category.id)}
                    className="ml-0.5 rounded-full px-1 text-[var(--ink-muted)] hover:bg-zinc-200 hover:text-red-700 disabled:opacity-40"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
