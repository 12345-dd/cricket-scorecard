import { stageLabel } from '@cricket/shared';

// Marks a playoff or knockout match: Semi-final 1, Final.
export const StageTag = ({ stage, className = '' }) =>
  stage && <span className={`shrink-0 rounded-md bg-highlight-400 px-1.5 py-0.5 text-xs leading-tight font-extrabold text-ink-950 ${className}`}>{stageLabel(stage)}</span>;
