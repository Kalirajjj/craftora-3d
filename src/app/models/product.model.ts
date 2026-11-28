export interface Product {
  id: string | number;
  name: string;
  category?: string;
  /** Id of the admin-managed category (the name above is kept in step with it). */
  categoryId?: number | null;
  price: number;
  originalPrice?: number;
  description: string;
  image?: string;
  imageUrl?: string; // Supports both image and imageUrl
  imagePublicId?: string; // Cloudinary asset public identifier
  images?: ProductImage[];
  availableColors?: string[];
  rating?: number;
  reviewCount?: number;
  featured?: boolean;
  dimensions?: string;
  weightGrams?: number;
  inStock?: boolean;
  slug?: string;
  badge?: string;
  material?: string;
  sizeCategory?: string;
  has3dModel?: boolean;
  /** Details the customer must enter when buying (e.g. the name for a keychain). Set by the admin. */
  customizationFields?: CustomizationField[];
}

export type CustomizationFieldType = 'TEXT' | 'TEXTAREA' | 'SELECT';

/** One input the admin asks the customer to fill in for a personalised product. */
export interface CustomizationField {
  /** Label shown to the customer, e.g. "Key Chain Name" or "Front name". Unique per product. */
  label: string;
  type: CustomizationFieldType;
  required: boolean;
  /** Maximum characters for TEXT / TEXTAREA. */
  maxLength?: number;
  /** Optional hint shown inside the box. */
  placeholder?: string;
  /** Choices for a SELECT field. */
  options?: string[];
  /** Only ask for this field when the dropdown with this label… */
  showWhenField?: string;
  /** …has this value (e.g. "Colour 2" only when "Colour style" = "Dual colour"). */
  showWhenValue?: string;
}

/** True if a field should be shown, given the values entered so far for that item. */
export function isFieldVisible(field: CustomizationField, values: Record<string, string>): boolean {
  return !field.showWhenField || (values[field.showWhenField] || '') === (field.showWhenValue || '');
}

/** What the customer entered for one customization field. */
export interface CustomizationValue {
  label: string;
  value: string;
  /** Which item of the line this is for (1-based) when quantity > 1; absent = every item. */
  unit?: number;
}

export const CUSTOMIZATION_TYPE_LABELS: Record<CustomizationFieldType, string> = {
  TEXT: 'Text box',
  TEXTAREA: 'Text area',
  SELECT: 'Dropdown'
};

/** True if the product asks the customer for any personalisation details. */
export function hasCustomization(product: { customizationFields?: CustomizationField[] } | null | undefined): boolean {
  return !!product?.customizationFields?.length;
}

/** Label for showing a value, e.g. "Item 2 · Name". */
export function customizationLabel(value: CustomizationValue): string {
  return value.unit ? `Item ${value.unit} · ${value.label}` : value.label;
}

/** Stable text form of the entered values, used to tell cart lines apart. */
export function customizationSignature(values: CustomizationValue[] | null | undefined): string {
  if (!values?.length) return '';
  return values.map(v => `${v.unit ? v.unit + '#' : ''}${v.label.trim().toLowerCase()}=${v.value.trim()}`).join('|');
}

export interface ProductImage {
  id?: number;
  url: string;
  publicId?: string;
  displayOrder: number;
}
