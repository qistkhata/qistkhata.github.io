import { getTranslations } from '../i18n/translations';
import type { Business, Customer, Language, ShopType } from '../types/models';

export const CASH_CUSTOMER_ID_PREFIX = 'cust_cash_';
// Fixed epoch timestamp so two devices creating the Cash customer offline
// produce identical metadata and merge into a single record without conflict.
export const CASH_CUSTOMER_EPOCH_ISO = '2000-01-01T00:00:00.000Z';
export const CASH_CUSTOMER_STORED_NAME = 'Cash customer';

export function getBusinessShopType(business?: Business | null): ShopType {
  return business?.shopType === 'cash_simple' ? 'cash_simple' : 'installment';
}

export function getCashCustomerId(businessId: string): string {
  return `${CASH_CUSTOMER_ID_PREFIX}${businessId}`;
}

export function isCashCustomerId(customerId?: string | null): boolean {
  return Boolean(customerId && customerId.startsWith(CASH_CUSTOMER_ID_PREFIX));
}

export function buildCashCustomerRecord(businessId: string): Customer {
  return {
    id: getCashCustomerId(businessId),
    businessId,
    name: CASH_CUSTOMER_STORED_NAME,
    phone: '',
    address: '',
    cnic: '',
    guarantorName: '',
    guarantorPhone: '',
    createdAt: CASH_CUSTOMER_EPOCH_ISO,
    updatedAt: CASH_CUSTOMER_EPOCH_ISO,
    deletedAt: null,
  };
}

export function getCustomerDisplayName(
  customer: Pick<Customer, 'id' | 'name'>,
  lang: Language
): string {
  if (isCashCustomerId(customer.id)) {
    return getTranslations(lang).simpleCash.cashCustomerName;
  }
  return customer.name;
}
