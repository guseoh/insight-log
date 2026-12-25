"use client";

/**
 * TipTap v3 + {@code @tiptap/markdown} 기반 실시간 라이브 마크다운 에디터 컴포넌트.
 * 사용자가 {@code # }, {@code - }, {@code > }, {@code **강조**} 등을 입력하면 즉시 읽기 서식으로 변환되며,
 * 백엔드 API와는 순수 Markdown 문자열로 양방향 동기화된다.
 */

import { useEffect, useImperativeHandle, useRef, forwardRef } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { Markdown } from "@tiptap/markdown";

export interface LiveMarkdownEditorHandle {
  focus: () => void;
  appendMarkdown: (markdown: string) => void;
}

interface LiveMarkdownEditorProps {
  value: string;
  onChange: (markdown: string) => void;
  placeholder?: string;
  disabled?: boolean;
  showToolbar?: boolean;
  toolbarExtra?: React.ReactNode;
  minHeightClass?: string;
  ariaLabel?: string;
}

export const LiveMarkdownEditor = forwardRef<LiveMarkdownEditorHandle, LiveMarkdownEditorProps>(
  function LiveMarkdownEditor(
    {
      value,
      onChange,
      placeholder = "## 핵심 요약\n\n- # 제목, - 목록, > 인용, **강조**를 입력하면 바로 변환됩니다.",
      disabled = false,
      showToolbar = true,
      toolbarExtra,
      minHeightClass = "min-h-[260px]",
      ariaLabel = "실시간 마크다운 노트 편집기",
    },
    ref,
  ) {
    const lastEmittedRef = useRef<string>(value);
    const onChangeRef = useRef(onChange);

    useEffect(() => {
      onChangeRef.current = onChange;
    }, [onChange]);

    const editor = useEditor({
      extensions: [
        StarterKit.configure({
          heading: { levels: [1, 2, 3] },
        }),
        Placeholder.configure({ placeholder }),
        Markdown,
      ],
      content: value,
      contentType: "markdown",
      editable: !disabled,
      immediatelyRender: false,
      editorProps: {
        attributes: {
          "aria-label": ariaLabel,
          class: `tiptap-editor-content h-full w-full outline-none ${minHeightClass}`,
        },
      },
      onUpdate: ({ editor: current }) => {
        const md = current
          .getMarkdown()
          .replace(/(?:^|\n)&nbsp;(?=\n|$)/g, "\n")
          .replace(/\n{3,}/g, "\n\n");
        lastEmittedRef.current = md;
        onChangeRef.current(md);
      },
    });

    useEffect(() => {
      if (!editor) return;
      editor.setEditable(!disabled);
    }, [editor, disabled]);

    useEffect(() => {
      if (!editor) return;
      if (value === lastEmittedRef.current) return;
      const currentMd = editor.getMarkdown();
      if (value === currentMd) {
        lastEmittedRef.current = value;
        return;
      }
      lastEmittedRef.current = value;
      editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false });
    }, [editor, value]);

    useImperativeHandle(
      ref,
      () => ({
        focus: () => {
          editor?.commands.focus("end");
        },
        appendMarkdown: (snippet: string) => {
          if (!editor) return;
          const current = editor.getMarkdown().trimEnd();
          const next = current.length === 0 ? snippet : `${current}\n\n${snippet}`;
          lastEmittedRef.current = next;
          editor.commands.setContent(next, { contentType: "markdown", emitUpdate: false });
          onChangeRef.current(next);
          editor.commands.focus("end");
        },
      }),
      [editor],
    );

    const toolbarBtnClass = (active: boolean) =>
      `rounded px-2 py-1 text-[11px] font-medium transition-colors ${
        active
          ? "bg-[var(--accent-soft)] text-[var(--accent-brand)]"
          : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
      }`;

    return (
      <div className="flex min-h-0 flex-1 flex-col">
        {showToolbar ? (
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5 border-y border-[var(--border-subtle)] py-1.5">
            <div className="flex flex-wrap items-center gap-0.5">
              <button
                type="button"
                disabled={disabled || !editor}
                onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
                className={toolbarBtnClass(Boolean(editor?.isActive("heading", { level: 2 })))}
                title="제목 (## )"
              >
                H2
              </button>
              <button
                type="button"
                disabled={disabled || !editor}
                onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
                className={toolbarBtnClass(Boolean(editor?.isActive("heading", { level: 3 })))}
                title="소제목 (### )"
              >
                H3
              </button>
              <button
                type="button"
                disabled={disabled || !editor}
                onClick={() => editor?.chain().focus().toggleBold().run()}
                className={toolbarBtnClass(Boolean(editor?.isActive("bold")))}
                title="굵게 (**텍스트**)"
              >
                <strong>B</strong>
              </button>
              <button
                type="button"
                disabled={disabled || !editor}
                onClick={() => editor?.chain().focus().toggleItalic().run()}
                className={toolbarBtnClass(Boolean(editor?.isActive("italic")))}
                title="기울임 (*텍스트*)"
              >
                <em>I</em>
              </button>
              <button
                type="button"
                disabled={disabled || !editor}
                onClick={() => editor?.chain().focus().toggleBulletList().run()}
                className={toolbarBtnClass(Boolean(editor?.isActive("bulletList")))}
                title="글머리 목록 (- )"
              >
                목록
              </button>
              <button
                type="button"
                disabled={disabled || !editor}
                onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                className={toolbarBtnClass(Boolean(editor?.isActive("orderedList")))}
                title="번호 목록 (1. )"
              >
                번호
              </button>
              <button
                type="button"
                disabled={disabled || !editor}
                onClick={() => editor?.chain().focus().toggleBlockquote().run()}
                className={toolbarBtnClass(Boolean(editor?.isActive("blockquote")))}
                title="인용 (> )"
              >
                인용
              </button>
              <button
                type="button"
                disabled={disabled || !editor}
                onClick={() => editor?.chain().focus().toggleCode().run()}
                className={toolbarBtnClass(Boolean(editor?.isActive("code")))}
                title="인라인 코드 (`코드`)"
              >
                코드
              </button>
            </div>
            {toolbarExtra ? <div className="flex items-center gap-1.5">{toolbarExtra}</div> : null}
          </div>
        ) : null}

        <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-4 focus-within:border-[var(--accent-brand)]">
          <EditorContent editor={editor} className="h-full" />
        </div>
      </div>
    );
  },
);
