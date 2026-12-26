import { describeRules } from '@cricket/shared';

export function RulesList({ rules }) {
  return (
    <ul className="divide-y-2 divide-rail border-y-2 border-rail">
      {describeRules(rules).map((line) => (
        <li key={line} className="py-2.5">
          {line}
        </li>
      ))}
    </ul>
  );
}
