import { describeRules } from '@cricket/shared';
import { PagedList } from '../../components/PagedList.jsx';

export function RulesList({ rules }) {
  return (
    <PagedList
      label="Rules"
      items={describeRules(rules)}
      row={3}
      column={22}
      renderItem={(line, index) => (
        <li key={index} className="flex items-center border-b border-slate-200 text-[15px] leading-tight">
          <span className="line-clamp-2 break-words">{line}</span>
        </li>
      )}
    />
  );
}
