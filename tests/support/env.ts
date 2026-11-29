/**
 * Where the suite points. Defaults match `docker compose up`.
 * For `pnpm dev` (Vite on 5173) run with WEB_URL=http://localhost:5173.
 */
export const WEB_URL = process.env.WEB_URL ?? 'http://localhost:8080';
export const API_URL = process.env.API_URL ?? 'http://localhost:3000';
export const MOCK_SAM_URL = process.env.MOCK_SAM_URL ?? 'http://localhost:4010';
export const MAILPIT_URL = process.env.MAILPIT_URL ?? 'http://localhost:8025';

export const AUTH_DIR = 'tests/.auth';
export const CONTRACTOR_STATE = `${AUTH_DIR}/contractor.json`;
export const ADMIN_STATE = `${AUTH_DIR}/admin.json`;
