export function formatEditorialDate(isoDate) {
  if (!isoDate) return '';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return String(isoDate);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const monthLabel = months[monthIdx] || parts[1];
  return `${monthLabel} ${parseInt(parts[2], 10)}, ${parts[0]}`;
}

export function computeReviewStats(reviews) {
  const list = Array.isArray(reviews) ? reviews : [];
  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sum = 0;
  let criticCount = 0;
  let audienceCount = 0;

  list.forEach((rev) => {
    const r = Math.min(5, Math.max(1, Math.round(Number(rev.rating) || 0)));
    distribution[r] = (distribution[r] || 0) + 1;
    sum += Number(rev.rating) || 0;
    if (rev.reviewerType === 'Critic') criticCount += 1;
    else audienceCount += 1;
  });

  const total = list.length;
  const average = total ? (sum / total).toFixed(1) : '0.0';
  return { total, average, distribution, criticCount, audienceCount };
}
