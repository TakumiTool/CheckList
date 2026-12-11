import type { ReactNode } from 'react';

/** 画面下部に固定するアクションバー（スマホで親指が届く位置） */
export default function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3">{children}</div>
    </div>
  );
}
