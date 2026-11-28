export type StoreSettingType = 'NUMBER' | 'TEXT' | 'DATE' | 'BOOLEAN';

/** One row on Admin → Store settings (stored in order-service). */
export interface StoreSetting {
  code: string;
  name: string;
  valueType: StoreSettingType;
  value: string;
  description?: string | null;
  /** Readable by the storefront (e.g. checkout). */
  publicVisible: boolean;
  /** Built-in setting used by the code: can't be deleted or change type. */
  system: boolean;
  updatedAt?: string;
}

export const STORE_SETTING_TYPE_LABELS: Record<StoreSettingType, string> = {
  NUMBER: 'Number',
  TEXT: 'Text',
  DATE: 'Date',
  BOOLEAN: 'Yes / No'
};
