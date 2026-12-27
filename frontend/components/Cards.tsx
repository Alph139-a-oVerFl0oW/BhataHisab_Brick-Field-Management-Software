import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';

type El = ReactElement<{ children?: ReactNode; colSpan?: number; 'data-label'?: ReactNode }>;
const list = (n: ReactNode) => Children.toArray(n).filter(isValidElement) as El[];
/** A wide table that turns into one card for each row on a phone. Every cell gets the heading of its column. */
export function Cards({ children }: { children: ReactNode }) {
  const parts = list(children), heads = list(list(parts.find((p) => p.type === 'thead')?.props.children)[0]?.props.children).map((h) => (typeof h.props.children === 'string' ? h.props.children : ''));
  return <div className="scroll wide-table cards"><table>{parts.map((p) => (p.type !== 'tbody' ? p : cloneElement(p, {}, list(p.props.children).map((tr) => cloneElement(tr, {}, list(tr.props.children).map((td, i) => (td.props.colSpan ? td : cloneElement(td, { 'data-label': heads[i] }))))))))}</table></div>;
}
