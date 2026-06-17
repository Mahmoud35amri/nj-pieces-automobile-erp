// Display formatting helpers (French locale, Tunisian Dinar).

export const formatDT = (n) => `${Number(n || 0).toFixed(2)} DT`;

export const formatNumber = (n) => Number(n || 0).toFixed(2);

export const formatDate = (d) => (d ? new Date(d).toLocaleDateString('fr-FR') : '—');

export const formatDateTime = (d) => (d ? new Date(d).toLocaleString('fr-FR') : '—');

export const MONTHS_FR = [
  'Janvier', 'Fevrier', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Aout', 'Septembre', 'Octobre', 'Novembre', 'Decembre',
];

export const monthLabel = (month, year) => `${MONTHS_FR[(Number(month) || 1) - 1]} ${year}`;

// Signed percentage / value for an evolution object { value, percent }
export const formatEvolution = (evo) => {
  if (!evo) return '—';
  if (evo.percent === null || evo.percent === undefined) return `${evo.value >= 0 ? '+' : ''}${formatNumber(evo.value)} DT`;
  const sign = evo.percent >= 0 ? '+' : '';
  return `${sign}${formatNumber(evo.percent)}% (${sign}${formatNumber(evo.value)} DT)`;
};
