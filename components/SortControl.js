'use client';

import { IconClock } from './Icons';

export function sortList(list, sortOrder = 'date_desc') {
  if (!Array.isArray(list)) return [];
  return [...list].sort((a, b) => {
    if (sortOrder === 'alpha_asc') {
      return (a.nome || '').localeCompare(b.nome || '', undefined, { numeric: true, sensitivity: 'base' });
    }
    if (sortOrder === 'alpha_desc') {
      return (b.nome || '').localeCompare(a.nome || '', undefined, { numeric: true, sensitivity: 'base' });
    }
    const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
    if (timeA !== timeB) {
      return sortOrder === 'date_asc' ? timeA - timeB : timeB - timeA;
    }
    return (a.nome || '').localeCompare(b.nome || '', undefined, { numeric: true, sensitivity: 'base' });
  });
}

export default function SortControl({ sortOrder, setSortOrder }) {
  const isDate = sortOrder === 'date_desc' || sortOrder === 'date_asc';
  const isAlpha = sortOrder === 'alpha_asc' || sortOrder === 'alpha_desc';

  const handleDateClick = () => {
    if (sortOrder === 'date_desc') {
      setSortOrder('date_asc');
    } else {
      setSortOrder('date_desc');
    }
  };

  const handleAlphaClick = () => {
    if (sortOrder === 'alpha_asc') {
      setSortOrder('alpha_desc');
    } else {
      setSortOrder('alpha_asc');
    }
  };

  return (
    <div className="sort-group" role="group" aria-label="Ordenação">
      <button
        type="button"
        className={`sort-btn ${isDate ? 'active' : ''}`}
        onClick={handleDateClick}
        title={sortOrder === 'date_asc' ? 'Cronológica: mais antigos → mais novos' : 'Cronológica: mais novos → mais antigos'}
      >
        <IconClock />
        <span>{sortOrder === 'date_asc' ? '↑' : '↓'}</span>
      </button>
      <button
        type="button"
        className={`sort-btn ${isAlpha ? 'active' : ''}`}
        onClick={handleAlphaClick}
        title={sortOrder === 'alpha_desc' ? 'Alfabética: Z → A' : 'Alfabética: A → Z'}
      >
        <span>{sortOrder === 'alpha_desc' ? 'Z-A' : 'A-Z'}</span>
      </button>
    </div>
  );
}
