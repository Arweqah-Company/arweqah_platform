import { z } from 'zod';

/** An empty field is "not given": the text becomes null. */
const optionalText = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);

/** A client is an owner party of projects (a ministry, an authority…): a name, an e-mail and a phone number (FR-258). */
export const upsertClientSchema = z.strictObject({
  name: z.string().trim().min(2).max(200),
  email: z.union([z.literal(''), z.string().trim().email().max(200)]).nullish().transform((v) => v || null),
  phone: optionalText(30),
});
export type UpsertClientInput = z.infer<typeof upsertClientSchema>;

export interface ClientDto {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  /** The number of projects of this client (a client with projects cannot be deleted). */
  projectsCount: number;
  /** Names of those projects, for the details window. */
  projectNames: string[];
}
