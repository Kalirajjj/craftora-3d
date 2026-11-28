export interface Category {
  id: string | number;
  name: string;
  slug: string;
  description: string;
  icon: string;
  itemCount: number;
  /** Picture shown on the home page category card (set from the admin Categories page). */
  imageUrl?: string;
  displayOrder?: number;
  /** Hidden categories are not shown in the storefront. */
  active?: boolean;
}

/** A category as the admin Categories page edits it. */
export interface AdminCategory {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  displayOrder: number;
  active: boolean;
  productCount: number;
}

export interface CategoryInput {
  name: string;
  description: string;
  displayOrder: number;
  active: boolean;
  removeImage?: boolean;
}
