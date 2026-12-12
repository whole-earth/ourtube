import type { ComponentProps } from 'react';
import styles from './ourtube.module.css';

export function Input(props: ComponentProps<'input'>) {
  return <input {...props} />;
}
export function Card({ className, ...props }: ComponentProps<'section'>) {
  return <section className={[styles.card, className].filter(Boolean).join(' ')} {...props} />;
}
