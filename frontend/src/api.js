async function req(path, opts = {}) {
  const res = await fetch('/api' + path, { headers: { 'Content-Type': 'application/json' }, ...opts });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  list: (params) => req('/invoices?' + new URLSearchParams(params)),
  get: (id) => req(`/invoices/${id}`),
  create: (body) => req('/invoices', { method: 'POST', body: JSON.stringify(body) }),
  verify: (id) => req(`/invoices/${id}/verify`, { method: 'POST' }),
  action: (id, body) => req(`/invoices/${id}/action`, { method: 'POST', body: JSON.stringify(body) }),
  stats: () => req('/stats'),
};

export const money = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(n) || 0);
