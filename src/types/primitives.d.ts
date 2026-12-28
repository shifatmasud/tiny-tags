import type {
  CSSProperties,
  ElementType,
  MouseEventHandler,
  ReactNode,
  RefAttributes
} from 'react';
import type Lenis from 'lenis';
import type { Transition } from 'framer-motion';
import type { FilterGroupId, TagGroup, TagItem } from '../data/tags.js';

declare module '../sound/sound.js' {
  export const Sound: {
    copy: () => void;
    select: () => void;
    deselect: () => void;
    tap: () => void;
    open: () => void;
    close: () => void;
    chapter: (freq?: number) => void;
  };
}

declare module '../components/InkButton.jsx' {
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
  export const InkButton: React.ForwardRefExoticComponent<InkButtonProps>;
}

declare module '../components/SplitText.jsx' {
  export function HeroSplitSequence(props: {
    lines: readonly string[];
    subtitle: string;
  }): React.JSX.Element;

  export function ScrollSplitText(props: {
    as?: ElementType;
    text: string;
    className?: string;
    style?: CSSProperties;
    id?: string;
    delay?: number;
    exitDelay?: number;
    immediate?: boolean;
  }): React.JSX.Element;

  export function MotionSplitText(props: {
    as?: ElementType;
    text: string;
    className?: string;
    style?: CSSProperties;
    id?: string;
    delay?: number;
    exitDelay?: number;
  }): React.JSX.Element;

  export function notifyHero3dReady(): void;
  export function whenIntroDone(): Promise<void>;
}

declare module '../components/FilterChips.jsx' {
  export function FilterChips(props: {
    groups: readonly TagGroup[];
    activeGroup: FilterGroupId;
    onSelect: (groupId: FilterGroupId) => void;
  }): React.JSX.Element;
}

declare module '../components/Odometer.jsx' {
  export function Odometer(props: {
    value: number;
    minDigits?: number;
    padZero?: boolean;
    className?: string;
  }): React.JSX.Element;
}

declare module '../components/SmoothHeight.jsx' {
  export function SmoothHeight(props: {
    measureKey: string | number;
    enterTransition?: Transition;
    exitTransition?: Transition;
    onResizeFrame?: () => void;
    overflow?: 'hidden' | 'visible';
    children: ReactNode;
  }): React.JSX.Element;
}

declare module '../components/CurtainFooter.jsx' {
  export function CurtainFooter(props: {
    title?: string;
    author?: string;
    href?: string;
    date?: string;
  }): React.JSX.Element;
}

declare module '../components/ThreeStage.jsx' {
  export function setUnifiedLenis(lenis: Lenis | null): void;
  export function TagStage3D(props: {
    tagId: string;
    radius?: number | null;
    isHero?: boolean;
    isModal?: boolean;
    className?: string;
    ariaLabel?: string;
    onClick?: MouseEventHandler<HTMLElement>;
  }): React.JSX.Element;
}

declare module '../components/TagModal.jsx' {
  export function TagModal(props: {
    tag: TagItem;
    getCardElement: (tagId: string) => HTMLElement | null;
    returnFocusTo: HTMLElement | null;
    isSelected: boolean;
    isCopied: boolean;
    onToggleSelected: (id: string) => void;
    onCopy: (text: string, label: string, keyId?: string | null) => void;
    onClosed: () => void;
  }): React.JSX.Element | null;
}

declare module '../components/Icons.jsx' {
  export interface IconProps {
    size?: number;
  }
  export function IconCopy(props: IconProps): React.JSX.Element;
  export function IconCheck(props: IconProps): React.JSX.Element;
  export function IconPlus(props: IconProps): React.JSX.Element;
  export function IconX(props: IconProps): React.JSX.Element;
  export function IconSearch(props: IconProps): React.JSX.Element;
  export function TinyTagsMark(props: IconProps): React.JSX.Element;
  export function IconBag(props: IconProps): React.JSX.Element;
}
