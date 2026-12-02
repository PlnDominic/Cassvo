export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  lastActive: string;
}

export interface LoginActivityRow {
  device: string;
  browser: string;
  location: string;
  time: string;
  status: "active" | "successful";
}

export interface ActiveSession {
  id: string;
  name: string;
  detail: string;
  time: string;
  current: boolean;
}
