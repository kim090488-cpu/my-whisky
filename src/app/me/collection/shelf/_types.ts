import type { CollectionStatus, WhiskyCountry } from "@/types/database";

export type ShelfBottle = {
  itemId: string;
  bottlingId: string;
  status: CollectionStatus;
  name: string;
  name_kr: string | null;
  distillery_name: string | null;
  distillery_name_kr: string | null;
  country: WhiskyCountry | null;
  label_image_url: string | null;
  cutout_url: string | null;
};
