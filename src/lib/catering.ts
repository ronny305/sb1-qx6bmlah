import { Armchair, Flame, Snowflake, UtensilsCrossed, ChefHat, Trash2, LucideIcon } from 'lucide-react';

export type CateringGroup =
  | 'tents-seating'
  | 'cooking'
  | 'cold-storage'
  | 'prep-tables'
  | 'smallwares-serving'
  | 'cleanup-safety';

export interface CateringGroupConfig {
  id: CateringGroup;
  label: string;
  icon: LucideIcon;
  color: string;
  bgColor: string;
  textColor: string;
}

export const CATERING_GROUPS: CateringGroupConfig[] = [
  { id: 'tents-seating', label: 'Tents & Seating', icon: Armchair, color: 'from-teal-600 to-teal-700', bgColor: 'bg-teal-50', textColor: 'text-teal-700' },
  { id: 'cooking', label: 'Cooking Equipment', icon: Flame, color: 'from-orange-500 to-red-500', bgColor: 'bg-orange-50', textColor: 'text-orange-700' },
  { id: 'cold-storage', label: 'Cold Storage & Beverage', icon: Snowflake, color: 'from-sky-500 to-sky-600', bgColor: 'bg-sky-50', textColor: 'text-sky-700' },
  { id: 'prep-tables', label: 'Prep & Work Tables', icon: ChefHat, color: 'from-slate-600 to-slate-700', bgColor: 'bg-slate-100', textColor: 'text-slate-700' },
  { id: 'smallwares-serving', label: 'Smallwares & Serving', icon: UtensilsCrossed, color: 'from-amber-500 to-amber-600', bgColor: 'bg-amber-50', textColor: 'text-amber-700' },
  { id: 'cleanup-safety', label: 'Cleanup, Water & Safety', icon: Trash2, color: 'from-emerald-600 to-emerald-700', bgColor: 'bg-emerald-50', textColor: 'text-emerald-700' },
];

export const getCateringGroup = (id: string | null | undefined) =>
  CATERING_GROUPS.find(group => group.id === id);
