import type {
  ElementType,
  ForwardRefExoticComponent,
  MouseEventHandler,
  ReactNode,
  RefAttributes
} from 'react';

export interface InkButtonProps extends RefAttributes<HTMLElement> {
  as?: ElementType;
  type?: 'button' | 'submit' | 'reset';
  href?: string;
  sm?: boolean;
  full?: boolean;
  icon?: boolean;
  light?: boolean;
  secondary?: boolean;
  ghost?: boolean;
  compact?: boolean;
  xs?: boolean;
  disabled?: boolean;
  className?: string;
  children?: ReactNode;
  onClick?: MouseEventHandler<HTMLElement>;
  'aria-label'?: string;
  'aria-pressed'?: boolean;
}

export const InkButton: ForwardRefExoticComponent<InkButtonProps>;
