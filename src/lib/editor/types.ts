import type { DemoContent } from '@/lib/templates/types';
import type { EditorSettings } from './model';

export type EditorAsset = {
  id: string;
  path: string;
  mediaType: string;
  byteSize: number;
  createdAt: string;
};

export type EditorProjectPayload = {
  id: string;
  title: string;
  templateSlug: string;
  templateVersion: number;
  content: DemoContent;
  settings: EditorSettings;
  status: string;
  accessExpiresAt: string | null;
  updatedAt: string;
  canEdit: boolean;
};

export type EditorVersion = {
  id: string;
  versionNumber: number;
  title: string | null;
  status: string;
  createdAt: string;
};
