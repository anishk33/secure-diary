import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import { EditorToolbar } from './EditorToolbar';
import { cn } from '@/lib/utils';
import { useEffect } from 'react';

interface EditorProps {
  content?: string;
  onChange: (content: string) => void;
  className?: string;
  editable?: boolean;
}

export function Editor({ content = '', onChange, className, editable = true }: EditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        bulletList: {
          keepMarks: true,
          keepAttributes: false,
        },
        orderedList: {
          keepMarks: true,
          keepAttributes: false,
        },
      }),
      Link.configure({
        openOnClick: false,
        autolink: true,
      }),
    ],
    content,
    editable,
    editorProps: {
      attributes: {
        class: cn(
          'prose prose-sm sm:prose-base lg:prose-lg dark:prose-invert focus:outline-none max-w-none min-h-[300px] p-4',
          className
        ),
      },
    },
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
  });

  // Update content if changed externally (e.g., loaded from DB)
  useEffect(() => {
    if (editor && content && content !== editor.getHTML()) {
      // Only set content if it's different to avoid cursor jumps/re-renders
      // And check if editor is empty to allow initial load
      if (editor.isEmpty) {
        editor.commands.setContent(content);
      }
    }
  }, [content, editor]);

  return (
    <div className="w-full border rounded-md bg-background flex flex-col overflow-hidden focus-within:ring-1 focus-within:ring-ring">
      {editable && <EditorToolbar editor={editor} />}
      <EditorContent editor={editor} className="flex-1 overflow-y-auto" />
    </div>
  );
}
