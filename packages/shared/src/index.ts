export type UserRole = 'admin' | 'member';
export type StoryPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface AcceptanceCriterion {
  id: string;
  text: string;
  done: boolean;
}

export interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  specialty: string | null;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  name: string;
  key: string;
  description: string;
  color: string;
  story_counter: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectMember {
  project_id: string;
  user_id: string;
  added_at: string;
  profile?: Profile;
}

export interface BoardColumn {
  id: string;
  project_id: string;
  name: string;
  slug: string;
  color: string;
  position: number;
  is_done: boolean;
  wip_limit: number | null;
  created_at: string;
}

export interface Tag {
  id: string;
  project_id: string;
  name: string;
  color: string;
  text_color: string;
  created_at: string;
}

export interface StoryAttachment {
  id: string;
  story_id: string;
  project_id: string;
  file_path: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  uploaded_by: string | null;
  created_at: string;
}

export interface Story {
  id: string;
  project_id: string;
  column_id: string;
  code: string;
  title: string;
  description: string;
  design_url: string | null;
  acceptance_criteria: AcceptanceCriterion[];
  priority: StoryPriority;
  due_date: string | null;
  position: number;
  assignee_id: string | null;
  created_by: string | null;
  updated_by?: string | null;
  archived_at: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  assignee?: Profile | null;
  creator?: Profile | null;
  updater?: Profile | null;
  tags?: Tag[];
  attachments?: StoryAttachment[];
}

export const SYNTHETIC_EMAIL_DOMAIN = 'users.internal';
export const USERNAME_REGEX = /^[a-z0-9_.-]{3,30}$/;

export function usernameToEmail(username: string): string {
  return `${username.trim().toLowerCase()}@${SYNTHETIC_EMAIL_DOMAIN}`;
}

export function slugifyColumnName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'columna';
}

export const PRIORITY_CONFIG: Record<
  StoryPriority,
  { label: string; bg: string; text: string }
> = {
  low: { label: 'Baja', bg: '#bae6fd', text: '#0c4a6e' },
  medium: { label: 'Media', bg: '#fde68a', text: '#713f12' },
  high: { label: 'Alta', bg: '#fca5a5', text: '#7f1d1d' },
  urgent: { label: 'Urgente', bg: '#e9d5ff', text: '#581c87' },
};

export const PASTEL_TAG_PRESETS = [
  { name: 'Verde', color: '#bbf7d0', text_color: '#14532d' },
  { name: 'Coral', color: '#fecaca', text_color: '#7f1d1d' },
  { name: 'Ámbar', color: '#fde68a', text_color: '#713f12' },
  { name: 'Cielo', color: '#bfdbfe', text_color: '#1e3a8a' },
  { name: 'Lavanda', color: '#e9d5ff', text_color: '#581c87' },
  { name: 'Menta', color: '#99f6e4', text_color: '#134e4a' },
  { name: 'Arena', color: '#e7e5e4', text_color: '#292524' },
];

export const PROJECT_COLOR_PRESETS = [
  '#a3e635',
  '#ef4444',
  '#38bdf8',
  '#c084fc',
  '#facc15',
  '#34d399',
  '#fb923c',
];

export const USER_SPECIALTIES: Array<{
  value: string;
  label: string;
  bg: string;
  text: string;
}> = [
  { value: 'Frontend', label: 'Frontend', bg: '#bfdbfe', text: '#1e3a8a' },
  { value: 'Backend', label: 'Backend', bg: '#bbf7d0', text: '#14532d' },
  { value: 'Full Stack', label: 'Full Stack', bg: '#e9d5ff', text: '#581c87' },
  { value: 'QA', label: 'QA', bg: '#fde68a', text: '#713f12' },
  { value: 'UI/UX', label: 'UI/UX', bg: '#fbcfe8', text: '#831843' },
  { value: 'DevOps', label: 'DevOps', bg: '#fed7aa', text: '#7c2d12' },
  { value: 'Mobile', label: 'Mobile', bg: '#99f6e4', text: '#134e4a' },
  { value: 'Tech Lead', label: 'Tech Lead', bg: '#fecaca', text: '#7f1d1d' },
  { value: 'PM', label: 'PM', bg: '#e7e5e4', text: '#292524' },
  { value: 'Agente IA', label: 'Agente IA', bg: '#d9f99d', text: '#365314' },
];

export function getSpecialtyBadge(specialty: string | null | undefined) {
  if (!specialty) return null;
  return (
    USER_SPECIALTIES.find((s) => s.value === specialty) ?? {
      value: specialty,
      label: specialty,
      bg: '#27272e',
      text: '#d4d4d8',
    }
  );
}
