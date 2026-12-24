import React from 'react';

interface CategoryLabelProps {
  label: string;
  className?: string;
}

export function CategoryLabel({ label, className }: CategoryLabelProps) {
  const parts = label.split(/(\([^)]+\))/g);
  return (
    <span className={className}>
      {parts.map((part, i) => {
        if (part.startsWith('(') && part.endsWith(')')) {
          return (
            <span key={i} className="text-[#686A78]">
              {part}
            </span>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
}

export function renderCategoryLabel(label: string, className?: string) {
  return <CategoryLabel label={label} className={className} />;
}
