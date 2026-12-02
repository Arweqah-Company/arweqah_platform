/** A client as the services read it (the project figures come from ClientProjectsPort). */
export interface ClientView {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
}

export interface ClientWrite {
  name: string;
  email: string | null;
  phone: string | null;
}
