import { z } from 'zod';

/** The owner party's sign-in: the e-mail and the password the project manager gave them. */
export const portalLoginSchema = z.strictObject({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
});
export type PortalLoginInput = z.infer<typeof portalLoginSchema>;

/** Who is signed in to the owner link and what the header shows. `preview` is true when the team looks at the portal as a person of the owner party. */
export interface PortalMeDto {
  person: { name: string; email: string };
  project: { name: string; client: string | null };
  preview: boolean;
}
