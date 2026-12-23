import {
  ActivityIcon, BabyIcon, BoneIcon, BrainIcon, EyeIcon, HandHeartIcon, HeartPulseIcon, PersonStandingIcon, RibbonIcon, SaladIcon, ScanFaceIcon, StethoscopeIcon,
  type LucideProps,
} from "lucide-react";
import type { ComponentType } from "react";

/** The icon set has no tooth, so this one is drawn in the same style. */
const ToothIcon = (props: LucideProps) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props} ref={undefined}>
    <path d="M12 5.5c-1.6-1-3-1.5-4.4-1.5C5 4 3.5 6 3.5 8.6c0 2.2.9 3.6 1.4 5.6.5 2.1.6 5.8 2.4 5.8 2 0 1.6-5.5 4.7-5.5s2.7 5.5 4.7 5.5c1.8 0 1.9-3.7 2.4-5.8.5-2 1.4-3.4 1.4-5.6C20.5 6 19 4 16.4 4 15 4 13.6 4.5 12 5.5Z" />
  </svg>
);

const ICONS: Record<string, ComponentType<LucideProps>> = {
  cardiology: HeartPulseIcon,
  orthopedics: BoneIcon,
  oncology: RibbonIcon,
  neurology: BrainIcon,
  dental: ToothIcon,
  "cosmetic-plastic-surgery": ScanFaceIcon,
  fertility: BabyIcon,
  ophthalmology: EyeIcon,
  gastroenterology: ActivityIcon,
  "organ-transplantation": HandHeartIcon,
  "spine-surgery": PersonStandingIcon,
  "bariatric-surgery": SaladIcon,
};

export function SpecialtyIcon({ slug, ...props }: { slug: string } & LucideProps) {
  const Icon = ICONS[slug] ?? StethoscopeIcon;
  return <Icon strokeWidth={1.6} aria-hidden="true" {...props} />;
}
