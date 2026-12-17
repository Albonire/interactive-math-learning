import { useLayoutEffect, useRef, type ReactNode } from 'react';

export function NotebookDialog({
  title,
  test_id,
  on_close,
  children,
}: {
  title: string;
  test_id: string;
  on_close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      className="notebook-dialog"
      ref={ref}
      aria-label={title}
      data-testid={test_id}
      onCancel={on_close}
      onClick={(event) => {
        if (event.target === event.currentTarget) on_close();
      }}
    >
      {children}
    </dialog>
  );
}
