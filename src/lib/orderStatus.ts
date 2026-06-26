export const ORDER_STATUSES = [
  { value: 'new', label: 'Новый' },
  { value: 'accepted', label: 'Принят' },
  { value: 'assembling', label: 'Собирается' },
  { value: 'courier', label: 'Передан курьеру' },
  { value: 'delivered', label: 'Доставлен' },
  { value: 'cancelled', label: 'Отменён' }
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number]['value'];

const statusValues = new Set<string>(ORDER_STATUSES.map((status) => status.value));

export function isOrderStatus(value: string): value is OrderStatus {
  return statusValues.has(value);
}
