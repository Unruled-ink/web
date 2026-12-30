'use client';

import { cx } from '@/lib/cx';

export type Tool = 'pen' | 'marker' | 'hi' | 'eraser' | 'lasso';

/** 立在托盘里的笔。选中的那支会升起来 */
function Barrel({ kind }: { kind: Tool }) {
  const id = `b-${kind}`;
  return (
    <svg viewBox="0 0 34 84" width="34" height="84" aria-hidden="true">
      <defs>
        <linearGradient id={id}>
          <stop offset="0" stopColor="#dfe1e5" />
          <stop offset=".22" stopColor="#ffffff" />
          <stop offset=".62" stopColor="#f4f5f7" />
          <stop offset="1" stopColor="#c9ccd3" />
        </linearGradient>
      </defs>
      {kind === 'pen' && (
        <>
          <path d="M13.6 13.5h6.8L25 30H9z" fill={`url(#${id})`} />
          <path d="M16.2 3.6q.8-1.8 1.6 0L20.6 14.2q-3.6 1.5-7.2 0z" fill="#15171a" />
          <path d="M9 30h16v56H9z" fill={`url(#${id})`} />
          <path d="M9 44h16v5H9z" fill="#15171a" />
        </>
      )}
      {kind === 'marker' && (
        <>
          <path d="M13 10l8-5v13h-8z" fill="#8d929b" />
          <path d="M11 18h12l4 14H7z" fill={`url(#${id})`} />
          <path d="M7 32h20v54H7z" fill={`url(#${id})`} />
          <path d="M7 46h20v7H7z" fill="#8d929b" />
        </>
      )}
      {kind === 'hi' && (
        <>
          <path d="M10 13l14-7v13H10z" fill="#ffd84d" />
          <path d="M9 19h16l2 12H7z" fill={`url(#${id})`} />
          <path d="M7 31h20v55H7z" fill={`url(#${id})`} />
          <path d="M7 45h20v9H7z" fill="#ffd84d" />
        </>
      )}
      {kind === 'eraser' && (
        <>
          <path d="M8 22V14a9 9 0 0 1 18 0v8z" fill="#f3a7a0" />
          <path d="M7 22h20v64H7z" fill={`url(#${id})`} />
          <path d="M7 22h20v7H7z" fill="#aeb2ba" />
        </>
      )}
      {kind === 'lasso' && (
        <>
          <path d="M17 4c6 0 10 3.6 10 8s-4 8-10 8S7 16.4 7 12s4-8 10-8z" fill="none" stroke="#8d929b" strokeWidth="2.2" strokeDasharray="3.6 3" />
          <path d="M9 26h16v60H9z" fill={`url(#${id})`} />
          <path d="M9 40h16v5H9z" fill="#c3c7ce" />
        </>
      )}
    </svg>
  );
}

const NAMES: Record<Tool, string> = { pen: 'Pen', marker: 'Marker', hi: 'Highlighter', eraser: 'Eraser', lasso: 'Lasso' };

export function Tray({ tools = ['pen', 'marker', 'hi', 'eraser', 'lasso'], value, onPick, children }: { tools?: Tool[]; value: Tool; onPick?: (t: Tool) => void; children?: React.ReactNode }) {
  return (
    <div className="tray">
      <div className="barrels">
        {tools.map((t) =>
          onPick ? (
            <button key={t} type="button" className={cx('barrel', t === value && 'on')} aria-pressed={t === value} aria-label={NAMES[t]} onClick={() => onPick(t)}>
              <Barrel kind={t} />
            </button>
          ) : (
            <span key={t} className={cx('barrel', t === value && 'on')} data-tool={t}>
              <Barrel kind={t} />
            </span>
          ),
        )}
      </div>
      {children}
    </div>
  );
}
