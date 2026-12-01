import { Injectable, NotFoundException } from '@nestjs/common';
import { currentLocale, withLocale } from '@dafne/backend-common';
import { CustomersService } from '@dafne/backend-customers';
import {
  DocumentSourceFor,
  type DocumentContext,
  type DocumentData,
  type DocumentSource,
} from '@dafne/backend-documents';
import { msg, InvoiceDetail, type CustomerAddress, type CustomerDetail } from '@dafne/contracts';
import { InvoicesService } from './invoices.service.ts';

/** The `resource` of the quotations' templates: GET /documents/quotation/:id/pdf. */
export const INVOICE_DOCUMENT = 'invoice';

/** An address as templates read it. */
export interface InvoiceDocumentAddress {
  street: string;
  postalCode: string | null;
  city: string;
  region: string | null;
  countryCode: string;
}

/**
 * What a quotation's templates can use, e.g. `{customer.name}`,
 * `{validUntil | date}`, `{total | currency}`, and the items' table row
 * `{#items}{position} {product} {quantity | number:2} {uom} {unitPrice | currency} {price | currency}{/items}`.
 * Values are raw (numbers, dates): the template's filters format them.
 */
export interface InvoiceDocumentData {
  id: number;
  status: string;
  salesOrderId: number | null;
  notes: string | null;
  createdAt: Date;
  createdBy: string | null;
  paymentTerm: {
    days: number | null;
  },
  customer: {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    fiscalCode: string | null;
    vatNumber: string | null;
    /** The billing address, else the head office, else the first one. */
    address: InvoiceDocumentAddress | null;
    billingAddress: InvoiceDocumentAddress | null;
  };
  items: {
    position: number;
    product: string;
    quantity: number;
    uom: string;
    /** The price of one unit of `uom`. */
    unitPrice: number;
    price: number;
  }[];
  /** The sum of the items' prices. */
  total: number;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/** The address a document shows for a customer. */
function documentAddress(addresses: CustomerAddress[]): InvoiceDocumentAddress | null {
  const found =
    addresses.find((address) => address.type === 'billing') ??
    addresses.find((address) => address.type === 'head_office') ??
    addresses[0];
  if (!found) {
    return null;
  }
  const { street, postalCode, city, region, countryCode } = found;
  return { street, postalCode, city, region, countryCode };
}

/** The address a document shows for a customer. */
function documentBillingAddress(addresses: CustomerAddress[]): InvoiceDocumentAddress | null {
  const found = addresses.find((address) => address.type === 'shipping');
  if (!found) {
    return null;
  }
  const { street, postalCode, city, region, countryCode } = found;
  return { street, postalCode, city, region, countryCode };
}

/** A quotation and its customer as its templates read them. */
export function invoiceDocumentData(invoice: InvoiceDetail, customer: CustomerDetail): InvoiceDocumentData {
  const items = invoice.items.map((item) => ({
    position: item.position,
    product: item.product.name,
    quantity: item.quantity,
    uom: item.uom.id,
    unitPrice: item.quantity ? round2(item.price / item.quantity) : 0,
    price: item.price,
  }));

  return {
    id: invoice.id,
    status: invoice.status,
    salesOrderId: invoice.salesOrderId,
    notes: invoice.notes,
    createdAt: invoice.createdAt,
    createdBy: invoice.createdBy?.name ?? null,
    paymentTerm: {
      days: invoice.paymentTerm?.days ?? null
    },
    customer: {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      fiscalCode: customer.fiscalCode,
      vatNumber: customer.vatNumber,
      address: documentAddress(customer.addresses),
      billingAddress: documentBillingAddress(customer.addresses),
    },
    items,
    total: round2(items.reduce((sum, item) => sum + item.price, 0)),
  };
}

/** The quotations' documents: GET /documents/quotation/:id/pdf. */
@Injectable()
@DocumentSourceFor(INVOICE_DOCUMENT)
export class InvoiceDocumentSource implements DocumentSource<InvoiceDocumentData> {
  constructor(
    private readonly invoices: InvoicesService,
    private readonly customers: CustomersService,
  ) {}

  /** Every user of the app can read quotations: only a missing one is refused (404). */
  async load(id: string, context: DocumentContext): Promise<DocumentData<InvoiceDocumentData>> {
    if (!/^\d{1,9}$/.test(id)) {
      throw new NotFoundException(msg('invoices.notFound'));
    }
    const found = await this.invoices.get(Number(id));
    const customer = await this.customers.get(found.customerId);
    // Its labels (products, units…) in the document's language: read again
    // in it when it isn't the request's.
    const language = customer.language ?? context.locale;
    const invoice =
      language === currentLocale()
        ? found
        : await withLocale(language, () => this.invoices.get(found.id));
    return {
      data: invoiceDocumentData(invoice, customer),
      fileName: `sales-order-${invoice.id}`,
      // Its template and formats follow the customer's language.
      language: customer.language,
    };
  }

  sample(_locale: string): InvoiceDocumentData {
    return {
      id: 1001,
      salesOrderId: 1000,
      status: 'draft',
      createdAt: new Date('2026-01-15T09:30:00Z'),
      notes: 'Delivery within 30 days.',
      createdBy: 'Mario Rossi',
      paymentTerm: {
        days: 30
      },
      customer: {
        id: 1,
        name: 'Acme S.r.l.',
        email: 'info@acme.example',
        phone: '+39 02 1234567',
        fiscalCode: '01234567890',
        vatNumber: 'IT01234567890',
        address: { street: 'Via Roma 1', postalCode: '20121', city: 'Milano', region: 'MI', countryCode: 'IT' },
        billingAddress: { street: 'Via Larga 1', postalCode: '20121', city: 'Milano', region: 'MI', countryCode: 'IT' },
      },
      items: [
        { position: 1, product: 'Widget', quantity: 10, uom: 'pc', unitPrice: 12.5, price: 125 },
        { position: 2, product: 'Gadget', quantity: 2.5, uom: 'kg', unitPrice: 40, price: 100 },
      ],
      total: 225,
    };
  }
}
