export type DeliveryMethod = 'pickup' | 'delivery';
export type PaymentMethod = 'card' | 'cash';

export interface ShippingRules {
    freeFrom: number;
    cost: number;
    dispatchDays: number;
}

export const DEFAULT_SHIPPING: ShippingRules = { freeFrom: 1500, cost: 250, dispatchDays: 2 };

export function calcShipping(
    method: DeliveryMethod,
    subtotal: number,
    rules: ShippingRules = DEFAULT_SHIPPING
): number {
    if (method === 'pickup') return 0;
    return subtotal >= rules.freeFrom ? 0 : rules.cost;
}

export function isShippingRules(value: unknown): value is ShippingRules {
    if (typeof value !== 'object' || value === null) return false;
    const v = value as Record<string, unknown>;
    return (
        typeof v.freeFrom === 'number' && v.freeFrom >= 0 &&
        typeof v.cost === 'number' && v.cost >= 0 &&
        typeof v.dispatchDays === 'number' && v.dispatchDays >= 0
    );
}